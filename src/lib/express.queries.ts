import {queryOptions} from '@tanstack/react-query';
import {getExpressAccess,getExpressDetail,getExpressHistory} from './express.functions';
export const expressAccessOptions=queryOptions({queryKey:['express','access'],queryFn:()=>getExpressAccess(),staleTime:30000});
export const expressDetailOptions=(id?:string)=>queryOptions({queryKey:['express','detail',id??'new'],queryFn:()=>getExpressDetail({data:id?{id}:{}}),staleTime:0});
export const expressHistoryOptions=(page=0)=>queryOptions({queryKey:['express','history',page],queryFn:()=>getExpressHistory({data:{page}}),staleTime:0});