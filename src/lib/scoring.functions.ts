import {createServerFn} from '@tanstack/react-start';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import {getCriterionDetails} from './scoring.server';

// Professional criterion wording is only served to signed-in users.
export const getProfessionalCriteria=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async()=>getCriterionDetails());
