import {Link,useRouter,type ErrorComponentProps} from '@tanstack/react-router';
import {Button} from '@/components/ui/button';
export function ExpressError({reset}:ErrorComponentProps){
 const router=useRouter();
 return <main className="max-w-xl mx-auto px-6 py-16"><h1 className="text-xl font-semibold">Express үнэлгээ уншигдсангүй</h1><p className="text-muted-foreground mt-3">Үнэлгээ олдсонгүй, хандах эрхгүй эсвэл холболт тасарсан байж болно.</p><div className="flex flex-wrap gap-3 mt-6"><Button onClick={()=>{void router.invalidate();reset()}}>Дахин оролдох</Button><Button variant="outline" asChild><Link to="/dashboard">Самбар руу буцах</Link></Button></div></main>;
}