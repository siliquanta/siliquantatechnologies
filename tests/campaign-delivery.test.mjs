import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {campaignMessage,simulationTransport,smtpOutcome,liveCampaignConfig} from '../src/lib/campaigns/hostinger.mjs';
import {processCampaignBatch,recipientToken,tokenHash} from '../src/lib/campaigns/worker.mjs';

const config={VERCEL_ENV:'production',CAMPAIGN_DELIVERY_MODE:'hostinger',CAMPAIGN_LIVE_APPROVED:'true',
  CAMPAIGN_MAILBOX_LIMITS_VERIFIED:'true',CAMPAIGN_SMTP_USER:'enquiries@siliquantatechnologies.com',
  CAMPAIGN_SMTP_PASSWORD:'dummy-test-secret',CAMPAIGN_MAX_PER_24H:'250',CAMPAIGN_MAX_PER_HOUR:'20',CAMPAIGN_MAX_PER_BATCH:'5'};
const url='https://www.siliquantatechnologies.com/email/unsubscribe/' + recipientToken('s'.repeat(32),'student@example.test');
const fixture={id:17,email:'student@example.test',subject:'Siliquanta test',body:'Synthetic content',unsubscribeUrl:url};
describe('Campaign sending safety',()=>{
  it('never opens transport or DB by default or in preview',async()=>{
    assert.equal(liveCampaignConfig({}),null);
    assert.deepEqual(await processCampaignBatch(()=>assert.fail('queried DB'),{...config,VERCEL_ENV:'preview'}),{status:'disabled',attempted:0});
    assert.equal(liveCampaignConfig({...config,CAMPAIGN_LIVE_APPROVED:'false'}),null);
    assert.equal(liveCampaignConfig({...config,CAMPAIGN_MAILBOX_LIMITS_VERIFIED:'false'}),null);
  });
  it('requires explicit bounded quotas and the exact sender',()=>{
    assert.equal(liveCampaignConfig(config).perHour,20);
    assert.throws(()=>liveCampaignConfig({...config,CAMPAIGN_MAX_PER_HOUR:'251'}));
    assert.throws(()=>liveCampaignConfig({...config,CAMPAIGN_MAX_PER_BATCH:'6'}));
    assert.throws(()=>liveCampaignConfig({...config,CAMPAIGN_MAX_PER_24H:'0'}));
    assert.throws(()=>liveCampaignConfig({...config,CAMPAIGN_SMTP_USER:'other@example.test'}));
  });
  it('renders an individual local MIME message, correct sender, unsubscribe headers and PDF',async()=>{
    const result = await simulationTransport().sendMail(campaignMessage({...fixture,attachment:Buffer.from('%PDF-1.7\n%synthetic fixture')}));
    assert.deepEqual(result.envelope.to,['student@example.test']);
    const mime = result.message.toString();
    assert.match(mime,/From: Siliquanta Technologies <enquiries@siliquantatechnologies\.com>/);
    assert.match(mime,/Reply-To: enquiries@siliquantatechnologies\.com/);
    assert.match(mime,/List-Unsubscribe-Post: List-Unsubscribe=One-Click/);
    assert.match(mime,/Content-Type: application\/pdf/);
    assert.match(mime,/Message-ID: <campaign-17@siliquantatechnologies\.com>/);
  });
  it('rejects multiple recipients, header injection, foreign URLs, oversized or non-PDF attachments',()=>{
    for (const change of [{email:'one@example.test,two@example.test'},{subject:'Header\r\nBcc: x'},
      {unsubscribeUrl:'https://elsewhere.test/unsubscribe'}, {unsubscribeUrl:url+'?query=1'}, {attachment:Buffer.from('not-PDF')},
      {attachment:Buffer.concat([Buffer.from('%PDF-'),Buffer.alloc(10_000_000)])}]) {
      assert.throws(()=>campaignMessage({...fixture,...change}));
    }
    assert.equal(tokenHash(recipientToken('s'.repeat(32),'student@example.test')).length,32);
  });
  it('backs off only on definite temporary rejection and never repeats uncertain DATA or authentication',()=>{
    assert.deepEqual(smtpOutcome({responseCode:451,command:'DATA'},1),{state:'queued',reason:'smtp_temporary',delaySeconds:60});
    assert.equal(smtpOutcome({responseCode:421},4).state,'failed');
    assert.equal(smtpOutcome({responseCode:550},1).state,'failed');
    assert.equal(smtpOutcome({responseCode:535,code:'EAUTH'},1).state,'review');
    assert.equal(smtpOutcome({command:'DATA',code:'ETIMEDOUT'},1).state,'review');
    assert.equal(smtpOutcome({command:'CONN',code:'ETIMEDOUT'},1).state,'queued');
  });
});
