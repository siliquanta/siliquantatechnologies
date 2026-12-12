// RFC 4180-style parser; bounded input is enforced by the caller. No external dependencies.
export function parseCsv(input:string):string[][]{
 const rows:string[][]=[];let row:string[]=[],field='',quoted=false,closed=false;
 const push=()=>{row.push(field);field='';closed=false};const finish=()=>{push();if(row.some(v=>v.trim()))rows.push(row);row=[]};
 const source=input.replace(/^\uFEFF/,'');
 for(let i=0;i<source.length;i++){const c=source[i];if(quoted){if(c==='"'){if(source[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true}}else field+=c;continue}
 if(c===','){push();continue}if(c==='\r'||c==='\n'){if(c==='\r'&&source[i+1]==='\n')i++;finish();continue}
 if(closed)throw Error('Unexpected text after closing quote');
 if(c==='"'){if(field)throw Error('Unexpected quote');quoted=true}else field+=c}
 if(quoted)throw Error('Unclosed quoted field');if(field||row.length||closed)finish();return rows;
}
export function csvCell(value:unknown){let s=String(value??'');if(/^[\s\uFEFF]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
export function csvText(rows:unknown[][]){return rows.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n'}
export function isoDay(value:string|undefined){if(!value||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;const date=new Date(value+'T00:00:00Z');return Number.isFinite(+date)&&date.toISOString().slice(0,10)===value?value:null}
