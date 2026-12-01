import {useEffect,useState} from 'react';
import {Link,useBlocker,useNavigate} from '@tanstack/react-router';
import {useQueryClient} from '@tanstack/react-query';
import {useServerFn} from '@tanstack/react-start';
import * as RadioGroup from '@radix-ui/react-radio-group';
import {ArrowLeft,ArrowRight,Check,CheckCircle2,Clock3,Layers,LoaderCircle,Save,ShieldCheck} from 'lucide-react';
import {toast} from 'sonner';
import {Button} from '@/components/ui/button';
import {Progress} from '@/components/ui/progress';
import {expressAnswerLabels,expressProgress,expressSaveSchema,expressTypeLabel,type ExpressAnswers} from '@/lib/express';
import {saveExpress,type ExpressDetail} from '@/lib/express.functions';
import {ExpressResultView} from './express-result';

export function ExpressIntroduction(){
 return <div className="express-page"><div className="express-introduction"><span className="express-eyebrow"><ShieldCheck size={16}/>Express түүх</span><h1>30 асуулттай Express шинээр эхлүүлэхгүй</h1><p className="express-intro-copy">Өмнөх 30 асуулттай үнэлгээний түүх ба дууссан үр дүн хэвээр хадгалагдана. Шинэ Quick Score 2.0 үнэлгээ 15 асуулттай бөгөөд нүүр хуудсаас бүртгэлгүй эхлүүлж болно.</p><div className="express-facts"><span><CheckCircle2/>Түүх хадгалагдсан</span><span><Layers/>Шинэ 15 асуулт</span><span><Clock3/>3–5 минут</span></div><div className="flex flex-wrap gap-3"><Button asChild><Link to="/">Quick Score 2.0 эхлүүлэх<ArrowRight/></Link></Button><Button asChild variant="outline"><Link to="/dashboard">Түүх ба самбар</Link></Button></div></div></div>;
}

export function ExpressAssessmentForm({detail}:{detail:ExpressDetail}){
 const assessment=detail.assessment;
 if(!assessment)return <ExpressIntroduction/>;
 if(assessment.status==='completed')return <ExpressResultView detail={detail}/>;
 if(assessment.status==='cancelled')return <section className="py-10"><h1 className="text-xl font-semibold">Энэ үнэлгээ цуцлагдсан байна</h1><Button asChild variant="outline" className="mt-5"><Link to="/dashboard">Самбар руу буцах</Link></Button></section>;
 return <Wizard key={assessment.id} detail={detail}/>;
}
function Wizard({detail}:{detail:ExpressDetail}){
 const assessment=detail.assessment;const navigate=useNavigate();const qc=useQueryClient();const save=useServerFn(saveExpress);
 const [answers,setAnswers]=useState<ExpressAnswers>(detail.answers);
 const [category,setCategory]=useState(()=>{const q=detail.criteria.find(x=>x.display_order===(assessment?.current_question??1));return Math.max(0,detail.categories.findIndex(c=>c.id===q?.category_id))});
 const [review,setReview]=useState(false);const [confirmed,setConfirmed]=useState(false);const [busy,setBusy]=useState(false);const [dirty,setDirty]=useState(false);const [saveError,setSaveError]=useState('');
 const blocker=useBlocker({shouldBlockFn:()=>dirty&&!busy,withResolver:true,enableBeforeUnload:dirty});
 useEffect(()=>{setConfirmed(false)},[answers]);
 if(!assessment)return null;
 const progress=expressProgress(detail.criteria,answers);const current=detail.categories[category];
 if(!current)return null;
 const questions=detail.criteria.filter(q=>q.category_id===current.id);
 async function persist(next=category,complete=false,exit=false){
  if(!assessment)return;setBusy(true);setSaveError('');
  try{
   const nextCategory=detail.categories[next];const firstQuestion=detail.criteria.find(q=>q.category_id===nextCategory?.id)?.display_order??1;
   const result=await save({data:expressSaveSchema.parse({id:assessment.id,organization_id:assessment.organization_id,scoring_version:assessment.scoring_version,business_type:assessment.business_type,current_question:complete?30:firstQuestion,action:complete?'complete':'save',answers,confirmed:complete&&confirmed})});
   setDirty(false);await qc.invalidateQueries({queryKey:['express','history']});
   if(complete){qc.removeQueries({queryKey:['express','detail',assessment.id]});await navigate({to:'/express-results/$id',params:{id:result.id}})}
   else if(exit){qc.removeQueries({queryKey:['express','detail',assessment.id]});await navigate({to:'/dashboard'})}
   else{setCategory(next);toast.success('Ноорог хадгалагдлаа.');window.scrollTo({top:0,behavior:'instant'})}
   return true;
  }catch(e){const message=e instanceof Error?e.message:'Үнэлгээ хадгалагдсангүй.';setSaveError(message);toast.error(message);return false}
  finally{setBusy(false)}
 }
 async function move(next:number){if(await persist(next))setReview(false)}
 return <div className="express-page">
  <div className="page-heading"><div><p className="express-eyebrow">FOOD BIZ SCORE EXPRESS</p><h1>{review?'Хариултаа нягтлах':'Бизнесийн төлөвшлийн үнэлгээ'}</h1><p>{assessment.business_name} · {expressTypeLabel(assessment.business_type)}</p></div><Button variant="outline" disabled={busy} onClick={()=>void persist(category,false,true)}><Save/>Хадгалаад гарах</Button></div>
  <section className="express-progress" aria-label="Үнэлгээний явц"><div className="flex flex-wrap gap-2 justify-between text-sm mb-3"><span><strong>{progress.answered} / 30</strong> хариулсан · {progress.unanswered.length} хариулаагүй</span><strong>{Math.round(progress.percent)}%</strong></div><Progress value={progress.percent} aria-label="Нийт явц"/><p className="text-xs text-muted-foreground mt-2" role="status">{busy?'Хадгалж байна…':dirty?'Хадгалаагүй өөрчлөлттэй':'Ноорог хадгалагдсан'}</p></section>
  {saveError&&<p role="alert" className="text-destructive text-sm my-3">{saveError} Хариултууд энэ хуудсанд хэвээр байна.</p>}
  {blocker.status==='blocked'&&<div role="alertdialog" aria-label="Хадгалаагүй өөрчлөлт" className="express-report-notice flex-wrap"><p>Хадгалаагүй хариултууд байна. Энэ хуудаснаас гарах уу?</p><Button variant="outline" onClick={()=>blocker.reset()}>Үлдэх</Button><Button variant="destructive" onClick={()=>blocker.proceed()}>Хадгалахгүй гарах</Button></div>}
  <div className="express-wizard-layout"><nav className="express-category-nav" aria-label="Үнэлгээний ангиллууд">{detail.categories.map((c,i)=>{const answered=detail.criteria.filter(q=>q.category_id===c.id&&answers[q.criterion_code]!=null).length;return <Button key={c.id} variant="ghost" className={`express-category-link ${!review&&i===category?'is-current':''}`} disabled={busy} aria-current={!review&&i===category?'step':undefined} onClick={()=>void move(i)}><span className="express-step-number">{answered===c.expected_criteria?<Check size={14}/>:i+1}</span><span className="min-w-0"><span className="block">{c.name_mn}</span><small className="text-muted-foreground">{answered}/{c.expected_criteria} · Жин {c.weight}%</small></span></Button>})}</nav>
   <div className="min-w-0">{review?<section><h2 className="text-xl font-semibold mb-4">Дуусгахын өмнөх баталгаажуулалт</h2><dl className="express-review-counts"><div><dt>Нийт</dt><dd>30</dd></div><div><dt>Хариулсан</dt><dd>{progress.answered}</dd></div><div><dt>Хариулаагүй</dt><dd>{progress.unanswered.length}</dd></div></dl><p className="text-sm mt-4 mb-5">Бизнесийн төрөл: <strong>{expressTypeLabel(assessment.business_type)}</strong></p>
   {progress.unanswered.length>0?<div className="border-l-2 border-destructive pl-4 mb-6"><h3 className="text-destructive font-semibold mb-2">Дараах асуултад хариулна уу</h3><div className="flex flex-wrap gap-2">{progress.unanswered.map(q=><Button key={q.id} variant="outline" size="sm" disabled={busy} onClick={()=>void move(detail.categories.findIndex(c=>c.id===q.category_id))}>{q.criterion_code}<ArrowRight/></Button>)}</div></div>:<p className="text-primary flex gap-2 items-center mb-6"><CheckCircle2 size={18}/>Бүх 30 асуултад хариулсан байна.</p>}
   <label className="flex gap-3 items-start text-sm mb-5"><input className="mt-1 accent-primary" type="checkbox" checked={confirmed} disabled={busy||progress.unanswered.length>0} onChange={e=>setConfirmed(e.target.checked)}/>Хариултуудаа нягталсан. Үнэлгээг дуусгаж, үр дүнг тооцоолохыг зөвшөөрч байна. Дууссан үнэлгээг өөрчлөхгүй.</label><Button disabled={busy||progress.unanswered.length>0||!confirmed} onClick={()=>void persist(category,true)}>{busy?<LoaderCircle className="animate-spin"/>:<CheckCircle2/>}Үнэлгээг дуусгах</Button></section>:<section><div className="flex items-start justify-between gap-3 mb-5"><div><p className="text-xs text-muted-foreground mb-1">Ангилал {category+1} / 8</p><h2 className="text-xl font-semibold">{current.name_mn}</h2></div><span className="tag shrink-0">Жин {current.weight}%</span></div><fieldset disabled={busy} className="min-w-0 space-y-4">{questions.map(q=><article className="express-question" key={q.id}><p className="express-question-code">{q.criterion_code}</p><h3 id={`question-${q.id}`} className="text-sm font-semibold leading-relaxed">{q.question_mn}</h3><RadioGroup.Root className="express-answer-options" aria-labelledby={`question-${q.id}`} value={answers[q.criterion_code]==null?'':String(answers[q.criterion_code])} onValueChange={v=>{setAnswers(a=>({...a,[q.criterion_code]:Number(v)}));setDirty(true)}}>{expressAnswerLabels.map((label,value)=><RadioGroup.Item key={value} value={String(value)} asChild><Button type="button" variant="outline" className={`express-answer ${answers[q.criterion_code]===value?'is-selected':''}`} aria-label={`${q.criterion_code}: ${value} — ${label}`}><span className="express-answer-value">{value}</span><span>{label}</span></Button></RadioGroup.Item>)}</RadioGroup.Root></article>)}</fieldset></section>}
   <div className="express-wizard-footer"><Button variant="outline" disabled={busy||(!review&&category===0)} onClick={()=>review?setReview(false):void move(category-1)}><ArrowLeft/>Буцах</Button><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={()=>void persist()}><Save/>Хадгалах</Button>{!review&&<Button disabled={busy} onClick={()=>{if(category<7)void move(category+1);else void persist().then(ok=>{if(ok)setReview(true)})}}>{category<7?'Дараах ангилал':'Хариултаа нягтлах'}<ArrowRight/></Button>}</div></div>
   </div>
  </div>
 </div>;
}