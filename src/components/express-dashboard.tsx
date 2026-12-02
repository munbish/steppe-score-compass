import {useState} from 'react';
import {Link} from '@tanstack/react-router';
import {useSuspenseQuery} from '@tanstack/react-query';
import {ArrowRight,ClipboardCheck,Layers,ChevronLeft,ChevronRight} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {expressHistoryOptions} from '@/lib/express.queries';
import {expressDate,expressDisplay,expressTypeLabel} from '@/lib/express';
import {useWebMCP} from 'use-webmcp-tool';
import {runWebMCPTool} from '@/lib/webmcp-telemetry';
export function ExpressDashboard(){
 const [page,setPage]=useState(0);const {data}=useSuspenseQuery(expressHistoryOptions(page));
 useWebMCP({
  name:'read_express_history',description:'Read only the Express assessment history currently visible on this page.',
  inputSchema:{type:'object',properties:{},additionalProperties:false},
  annotations:{readOnlyHint:true,untrustedContentHint:true},
  execute:()=>runWebMCPTool('read_express_history',()=>data.rows.length===0?'Express үнэлгээ хараахан алга.':data.rows.map(a=>`${a.id}: ${a.business_name} · ${a.status} · ${a.quick_score_results[0]?`${expressDisplay(a.quick_score_results[0].total_score)} / 100`:'Оноо гараагүй'}`).join('\n')),
 });
 const statusLabels:Record<string,string>={draft:'Ноорог',in_progress:'Үргэлжилж байна',completed:'Дууссан',cancelled:'Цуцлагдсан'};
 return <section className="express-dashboard-section"><div className="express-products"><article className="express-product express-product-quick"><ClipboardCheck/><div><h2>FOOD BIZ SCORE QUICK 2.0</h2><p>15 асуулт · 6 ангилал · 3–5 минут</p></div><Button asChild><Link to="/">Шинэ үнэлгээ эхлүүлэх<ArrowRight/></Link></Button></article><article className="express-product"><Layers/><div><h2>FOOD BIZ SCORE PROFESSIONAL</h2><p>70 шалгуур · 7 ангилал · Санхүүгийн үзүүлэлтүүд</p></div><Button asChild variant="outline"><Link to="/assessments" search={{org:undefined,id:undefined}}>Professional эхлүүлэх<ArrowRight/></Link></Button></article></div>
  <div className="flex justify-between gap-3 items-center mt-6 mb-3"><h2 className="text-base font-semibold">Express үнэлгээний түүх</h2><span className="text-sm text-muted-foreground">{data.count} үнэлгээ</span></div>
  {data.rows.length===0?<p className="text-sm text-muted-foreground py-4">Express үнэлгээ хараахан алга.</p>:<ul className="express-history">{data.rows.map(a=><li key={a.id}><div className="min-w-0"><h3 className="font-semibold text-sm break-words">{a.business_name}</h3><p className="text-xs text-muted-foreground mt-1">{expressTypeLabel(a.business_type)} · {expressDate(a.completed_at??a.updated_at)}</p></div><span className={`tag ${a.status==='completed'?'':'warning'}`}>{statusLabels[a.status]??a.status}</span>{a.quick_score_results[0]&&<strong className="text-sm">{expressDisplay(a.quick_score_results[0].total_score)} / 100</strong>}{a.status==='completed'?<Button asChild size="sm" variant="outline"><Link to="/express-results/$id" params={{id:a.id}}>Үр дүн<ArrowRight/></Link></Button>:['draft','in_progress'].includes(a.status)?<Button asChild size="sm" variant="outline"><Link to="/express-assessment" search={{id:a.id}}>Үргэлжлүүлэх<ArrowRight/></Link></Button>:null}</li>)}</ul>}
  {data.count>20&&<div className="flex justify-end items-center gap-3 mt-3"><Button variant="outline" size="icon" aria-label="Өмнөх үнэлгээнүүд" disabled={page===0} onClick={()=>setPage(page-1)}><ChevronLeft/></Button><span className="text-xs">{page+1} / {Math.ceil(data.count/20)}</span><Button variant="outline" size="icon" aria-label="Дараах үнэлгээнүүд" disabled={(page+1)*20>=data.count} onClick={()=>setPage(page+1)}><ChevronRight/></Button></div>}
 </section>;
}