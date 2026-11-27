import {createContext,useContext,useState,useEffect,type ReactNode} from 'react';
import type {User} from '@supabase/supabase-js';
import {supabase} from '@/integrations/supabase/client';
import {useRouter} from '@tanstack/react-router';
import {useQueryClient} from '@tanstack/react-query';
const SessionContext=createContext<{user:User|null;loading:boolean}>({user:null,loading:true});
export function SessionProvider({children}:{children:ReactNode}) {
 const [user,setUser]=useState<User|null>(null);const [loading,setLoading]=useState(true);const router=useRouter();const queryClient=useQueryClient();
 useEffect(()=>{
  let active=true;supabase.auth.getUser().then(({data})=>{if(active){setUser(data.user);setLoading(false)}});
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
   if(!['SIGNED_IN','SIGNED_OUT','USER_UPDATED'].includes(event))return;
   setUser(session?.user??null);setLoading(false);
   // Run invalidation outside the auth callback to avoid auth client lock contention.
   setTimeout(()=>{router.invalidate();if(event!=='SIGNED_OUT')queryClient.invalidateQueries()},0);
  });
  return ()=>{active=false;subscription.unsubscribe()};
 },[router,queryClient]);
 return <SessionContext.Provider value={{user,loading}}>{children}</SessionContext.Provider>;
}
export const useSession=()=>useContext(SessionContext);
