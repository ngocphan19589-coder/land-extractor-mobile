'use strict';
const fields=[['parcel','Thửa đất số'],['map','Tờ bản đồ số'],['address','Địa chỉ trên GCN'],['newAddress','Địa chỉ hiện nay (nếu thay đổi)'],['title','Tên đầy đủ giấy chứng nhận'],['serial','Số phát hành GCN'],['register','Số vào sổ cấp GCN'],['authority','Cơ quan cấp'],['issued','Ngày cấp (dd/mm/yyyy)'],['changed','Ngày biến động cần ghi (nếu có)'],['owners','Người sử dụng đất/chủ sở hữu theo hồ sơ']];
const optional=new Set(['newAddress','changed']);
const titles=['Giấy chứng nhận Quyền sử dụng đất','Giấy chứng nhận Quyền sở hữu nhà ở và Quyền sử dụng đất ở','Giấy chứng nhận Quyền sử dụng đất, Quyền sở hữu nhà ở và tài sản khác gắn liền với đất','Giấy chứng nhận Quyền sử dụng đất, Quyền sở hữu tài sản gắn liền với đất'];
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/[đĐ]/g,'d').toLowerCase();
const clean=s=>s.replace(/\s+/g,' ').trim().replace(/^[\s:;,.|]+|[\s:;,.|]+$/g,'');
function date(s){const m=/^(\d{1,2})\s*[/.\-]\s*(\d{1,2})\s*[/.\-]\s*(\d{4})$/.exec(s.trim());if(!m)return '';const d=new Date(Date.UTC(+m[3],+m[2]-1,+m[1]));return +m[3]===d.getUTCFullYear()&&+m[2]===d.getUTCMonth()+1&&+m[1]===d.getUTCDate()?`${m[1].padStart(2,'0')}/${m[2].padStart(2,'0')}/${m[3]}`:'';}
function extract(records,pass){const out=Object.fromEntries(fields.map(([k])=>[k,[]])),events=[];for(const rec of records){const raw=rec[pass].normalize('NFC'), f=fold(raw);const add=(k,v,tag='')=>{if(v&&clean(v))out[k].push({v:clean(v),source:rec.source+tag});};const cap=(k,re,fn=x=>x)=>{for(const m of f.matchAll(re)){const start=m.index+m[0].lastIndexOf(m[1]);add(k,fn(raw.slice(start,start+m[1].length)));}};
cap('parcel',/thua\s+dat\s+so\s*[:. ]*([0-9]+[a-z]?)\b/g);cap('map',/to\s+ban\s+do\s+so\s*[:. ]*([0-9]+[a-z]?)\b/g);cap('serial',/(?:\bso\s+(?:phat\s+hanh\s*(?:gcn)?\s*)?[:. ]*|^)([a-z]{2}\s*\d{6})\b/gm,x=>x.replace(/\s/g,'').toUpperCase().replace(/^(.{2})/,'$1 '));cap('register',/so\s+vao\s+so\s+cap\s*(?:gcn\s*(?:qsdd)?|giay\s+chung\s+nhan(?:\s+quyen\s+su\s+dung\s+dat)?)?\s*[:. ]*([a-z]{0,5}\s*\d{3,10}(?:[/-][a-z0-9]+)?)\b/g,x=>x.replace(/\s/g,'').toUpperCase());cap('address',/dia\s+chi\s+thua\s+dat\s*[:. ]*([^\n]+)/g,x=>x.replace(/\s+-\s+/g,', '));
const joined=f.replace(/\s+/g,' ');for(const t of [...titles].reverse()){if(joined.includes(fold(t).replace(/,/g,''))||joined.replace(/,/g,'').includes(fold(t).replace(/,/g,''))){add('title',t);break;}}
if(!/trang bo sung|chuyen nhuong/.test(f)){cap('authority',/uy\s+ban\s+nhan\s+dan\s*\n\s*((?:thi xa|huyen|thanh pho|tinh|quan)\s+[^\n]+)/g,x=>'UBND '+x);cap('issued',/ngay\s*(\d{1,2}\s*thang\s*\d{1,2}\s*nam\s*\d{4})/g,x=>date(x.match(/\d+/g).join('/')));}
const lines=raw.split('\n');for(let i=0;i<lines.length;i++){const l=fold(lines[i]);if(/chuyen\s+nhuong|tang\s+cho|thua\s+ke|the\s+chap|dinh\s+chinh|cap\s+doi|thay\s+doi/.test(l)){const snippet=lines.slice(Math.max(0,i-1),i+4).join('\n');events.push({source:rec.source,v:snippet});if(/chuyen\s+nhuong\s+cho|tang\s+cho|nhan\s+thua\s+ke/.test(l)){const dm=lines.slice(Math.max(0,i-1),i+1).join(' ').match(/\b\d{1,2}\s*[/.-]\s*\d{1,2}\s*[/.-]\s*\d{4}\b/);if(dm)add('changed',date(dm[0]),' • chuyển quyền (kiểm tra ngày)');const ctx=lines.slice(i,i+4).join(' ');const names=[];for(const m of fold(ctx).matchAll(/\b(ong|ba)\s*:?\s+([a-z]+(?:\s+[a-z]+){1,7}?)\s*[,;]?\s*(?=sinh\s+nam|cmnd|cccd|can\s+cuoc)/g)){const j=m.index+m[0].indexOf(m[2]);names.push((m[1]==='ong'?'Ông ':'Bà ')+ctx.slice(j,j+m[2].length).toUpperCase());}if(names.length)add('owners',names.join(' và '),' • chuyển quyền (kiểm tra đủ tên)');}}}
if(/ten nguoi su dung dat|chu so huu/.test(f)){const names=[];for(const m of f.matchAll(/^\s*(ong|ba)\s*:\s*([^\n,;]+)/gm)){const j=m.index+m[0].lastIndexOf(m[2]);names.push((m[1]==='ong'?'Ông ':'Bà ')+clean(raw.slice(j,j+m[2].length)).toUpperCase());}if(names.length)add('owners',names.join(' và '),' • đứng tên ban đầu');}}
return {out,events};}
function suggest(a,b,k){let aa=a.out[k],bb=b.out[k];if(k==='owners'&&[...aa,...bb].some(x=>x.source.includes('chuyển quyền'))){aa=aa.filter(x=>x.source.includes('chuyển quyền'));bb=bb.filter(x=>x.source.includes('chuyển quyền'));}const av=[...new Set(aa.map(x=>x.v))],bv=[...new Set(bb.map(x=>x.v))],all=[...new Set([...av,...bv])];return {value:all.length===1?all[0]:'',hint:all.length===0?'Chưa nhận diện; nhập từ hồ sơ gốc.':av.length===1&&bv.length===1&&av[0]===bv[0]?'Trùng hai lượt — vẫn cần xác nhận.':all.length===1?'Chỉ nhận diện một lượt — kiểm tra.':'Nhiều khả năng — không tự chọn.',details:[...aa.map(x=>`L1 ${x.source}: ${x.v}`),...bb.map(x=>`L2 ${x.source}: ${x.v}`)].join('\n')};}
function validate(d){const e=[];for(const [k,l] of fields){if(!optional.has(k)&&!d[k]?.trim())e.push('Thiếu '+l);}for(const k of ['issued','changed'])if(d[k]&&!date(d[k]))e.push('Ngày không hợp lệ: '+k);const sortable=x=>date(x).split('/').reverse().join('');if(date(d.issued||'')&&date(d.changed||'')&&sortable(d.changed)<sortable(d.issued))e.push('Ngày biến động trước ngày cấp.');for(const k of ['parcel','map'])if(d[k]&&!/^\d+[a-z]?(?:[./-]\d+[a-z]?)*$/i.test(d[k]))e.push('Kiểm tra số thửa/tờ bản đồ.');if(d.title&&!fold(d.title).startsWith('giay chung nhan'))e.push('Kiểm tra tên GCN.');return e;}
function compose(d){const e=validate(d);if(e.length)throw Error(e.join('\n'));return `Quyền sử dụng đất tại thửa đất số ${d.parcel}, tờ bản đồ số ${d.map}, tại ${d.address}${d.newAddress?' (Nay là '+d.newAddress+')':''} theo ${d.title} số ${d.serial}, số vào sổ cấp ${fold(d.title)===fold(titles[0])?'GCN QSDĐ':'GCN'} ${d.register} do ${d.authority} cấp ngày ${date(d.issued)}${d.changed?', cập nhật biến động ngày '+date(d.changed):''}.`;}

function quickSuggest(a,b,k){
 const s=suggest(a,b,k);
 let aa=a.out[k],bb=b.out[k];
 if(k==='owners'&&[...aa,...bb].some(x=>x.source.includes('chuyển quyền'))){aa=aa.filter(x=>x.source.includes('chuyển quyền'));bb=bb.filter(x=>x.source.includes('chuyển quyền'));}
 const vals=[...new Set([...aa,...bb].map(x=>x.v))];
 // Only suggest a conflicting numeric value if it occurs in both passes
 // and on at least two distinct source regions. Always expose the conflict.
 if(!s.value&&['parcel','map','serial','register'].includes(k)){
  const count=v=>new Set([...aa,...bb].filter(x=>x.v===v).map(x=>x.source)).size;
  const ranked=vals.filter(v=>aa.some(x=>x.v===v)&&bb.some(x=>x.v===v)&&count(v)>=2);
  if(ranked.length===1){s.value=ranked[0];s.hint='Gợi ý ưu tiên, có dữ liệu mâu thuẫn — phải kiểm tra.';}
 }
 return {...s,choices:vals,review:!s.value||vals.length!==1||!aa.some(x=>x.v===s.value)||!bb.some(x=>x.v===s.value)};
}
function draft(d){
 const v=k=>d[k]?.trim()||'[CHƯA RÕ: '+fields.find(x=>x[0]===k)[1]+']';
 const dt=k=>date(d[k]||'')||v(k);
 return 'Quyền sử dụng đất tại thửa đất số '+v('parcel')+', tờ bản đồ số '+v('map')+', tại '+v('address')+(d.newAddress?' (Nay là '+d.newAddress+')':'')+' theo '+v('title')+' số '+v('serial')+', số vào sổ cấp '+(fold(d.title||'')===fold(titles[0])?'GCN QSDĐ':'GCN')+' '+v('register')+' do '+v('authority')+' cấp ngày '+dt('issued')+(d.changed?', cập nhật biến động ngày '+dt('changed'):'')+'.';
}
if(typeof module!=='undefined')module.exports={fields,extract,suggest,quickSuggest,draft,validate,compose,date,titles};
