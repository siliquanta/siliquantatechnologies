const assert=require('node:assert/strict');
const {test}=require('node:test');
const {parseEventCalendar}=require('../src/lib/event-calendar-invite.ts');

const date=new Date('2030-06-01T07:00:00Z');
function file(start,extra=[],name='session.ics'){
 return new File([['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//SQ29//Fixture//EN','BEGIN:VEVENT','UID:test@example.invalid','DTSTAMP:20291201T120000Z',start,...extra,'END:VEVENT','END:VCALENDAR',''].join('\r\n')],name,{type:'text/calendar'});
}
test('UTC and explicit India timezone resolve to the same session instant',async()=>{
 for(const start of ['DTSTART:20300601T070000Z','DTSTART;TZID=Asia/Kolkata:20300601T123000']){
  const result=await parseEventCalendar(file(start),date);
  assert.ok(result.ok);
  assert.ok(result.text.includes(start));
 }
});
test('rejects ambiguous, invalid, and mismatched dates and an end before start',async()=>{
 for(const start of ['DTSTART:20300601T123000','DTSTART:20300230T070000Z','DTSTART:20300601T080000Z']){
  assert.equal((await parseEventCalendar(file(start),date)).ok,false);
 }
 assert.equal((await parseEventCalendar(file('DTSTART:20300601T070000Z',['DTEND:20300601T060000Z']),date)).ok,false);
});
test('rejects empty, oversized, non-ICS and recurring uploads',async()=>{
 for(const value of [new File([], 'session.ics'),new File(['x'.repeat(65537)],'session.ics'),file('DTSTART:20300601T070000Z',[],'session.txt'),file('DTSTART:20300601T070000Z',['RRULE:FREQ=WEEKLY'])]){
  assert.equal((await parseEventCalendar(value,date)).ok,false);
 }
});
