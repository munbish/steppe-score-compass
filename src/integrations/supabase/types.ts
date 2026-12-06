export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      assessment_answers: {
        Row: {
          assessment_id: string
          criterion_id: string
          id: string
          note: string | null
          organization_id: string
          score: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          criterion_id: string
          id?: string
          note?: string | null
          organization_id: string
          score?: number | null
          updated_at?: string
        }
        Update: {
          assessment_id?: string
          criterion_id?: string
          id?: string
          note?: string | null
          organization_id?: string
          score?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_answers_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_answers_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      assessments: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by: string
          current_step: number
          id: string
          organization_id: string
          period: string | null
          scoring_version: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by?: string
          current_step?: number
          id?: string
          organization_id: string
          period?: string | null
          scoring_version?: string
          status?: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by?: string
          current_step?: number
          id?: string
          organization_id?: string
          period?: string | null
          scoring_version?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_scoring_version_fk"
            columns: ["scoring_version"]
            isOneToOne: false
            referencedRelation: "scoring_versions"
            referencedColumns: ["version"]
          },
          {
            foreignKeyName: "assessments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: Json | null
          entity: string | null
          entity_id: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: Json | null
          entity?: string | null
          entity_id?: string | null
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: Json | null
          entity?: string | null
          entity_id?: string | null
          id?: string
        }
        Relationships: []
      }
      benchmark_data: {
        Row: {
          business_type: string
          created_at: string
          id: string
          location: string | null
          metric: string
          period: string | null
          revenue_range: string | null
          size_range: string | null
          value: number
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          business_type: string
          created_at?: string
          id?: string
          location?: string | null
          metric: string
          period?: string | null
          revenue_range?: string | null
          size_range?: string | null
          value: number
          verified?: boolean
        }
        Update: {
          business_type?: string
          created_at?: string
          id?: string
          location?: string | null
          metric?: string
          period?: string | null
          revenue_range?: string | null
          size_range?: string | null
          value?: number
          verified?: boolean
        }
        Relationships: []
      }
      business_profiles: {
        Row: {
          assessment_id: string
          data: NonNullable<Json>
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          data?: NonNullable<Json>
          organization_id: string
          updated_at?: string
        }
        Update: {
          assessment_id?: string
          data?: NonNullable<Json>
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_profiles_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: true
            referencedRelation: "assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_profiles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      consulting_projects: {
        Row: {
          amount: number | null
          created_at: string
          id: string
          lead_id: string | null
          organization_id: string | null
          paid: boolean
          service: string | null
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          created_at?: string
          id?: string
          lead_id?: string | null
          organization_id?: string | null
          paid?: boolean
          service?: string | null
          status?: string
          title: string
        }
        Update: {
          amount?: number | null
          created_at?: string
          id?: string
          lead_id?: string | null
          organization_id?: string | null
          paid?: boolean
          service?: string | null
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "consulting_projects_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consulting_projects_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_leads: {
        Row: {
          assessment_status: string
          business_category: string | null
          company_name: string
          consulting_service: string | null
          contact_email: string | null
          contact_person: string | null
          contact_phone: string | null
          contract_status: string
          created_at: string
          follow_up_date: string | null
          id: string
          next_action: string | null
          organization_id: string | null
          project_owner: string | null
          proposal_status: string
          quotation_amount: number | null
          stage: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_status?: string
          business_category?: string | null
          company_name: string
          consulting_service?: string | null
          contact_email?: string | null
          contact_person?: string | null
          contact_phone?: string | null
          contract_status?: string
          created_at?: string
          follow_up_date?: string | null
          id?: string
          next_action?: string | null
          organization_id?: string | null
          project_owner?: string | null
          proposal_status?: string
          quotation_amount?: number | null
          stage?: string
          updated_at?: string
        }
        Update: {
          assessment_status?: string
          business_category?: string | null
          company_name?: string
          consulting_service?: string | null
          contact_email?: string | null
          contact_person?: string | null
          contact_phone?: string | null
          contract_status?: string
          created_at?: string
          follow_up_date?: string | null
          id?: string
          next_action?: string | null
          organization_id?: string | null
          project_owner?: string | null
          proposal_status?: string
          quotation_amount?: number | null
          stage?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_leads_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_leads_project_owner_fkey"
            columns: ["project_owner"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_records: {
        Row: {
          assessment_id: string
          data: NonNullable<Json>
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          data?: NonNullable<Json>
          organization_id: string
          updated_at?: string
        }
        Update: {
          assessment_id?: string
          data?: NonNullable<Json>
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_records_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: true
            referencedRelation: "assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_records_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          amount: number
          created_at: string
          currency: string
          ebarimt_attempts: number
          ebarimt_consumer_no: string | null
          ebarimt_customer_reg_no: string | null
          ebarimt_ddtd: string | null
          ebarimt_next_attempt_at: string | null
          ebarimt_receipt_delivered: boolean
          ebarimt_status: string | null
          id: string
          organization_id: string | null
          phone: string | null
          quick_assessment_id: string | null
          service: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          currency?: string
          ebarimt_attempts?: number
          ebarimt_consumer_no?: string | null
          ebarimt_customer_reg_no?: string | null
          ebarimt_ddtd?: string | null
          ebarimt_next_attempt_at?: string | null
          ebarimt_receipt_delivered?: boolean
          ebarimt_status?: string | null
          id?: string
          organization_id?: string | null
          phone?: string | null
          quick_assessment_id?: string | null
          service: string
          status?: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          ebarimt_attempts?: number
          ebarimt_consumer_no?: string | null
          ebarimt_customer_reg_no?: string | null
          ebarimt_ddtd?: string | null
          ebarimt_next_attempt_at?: string | null
          ebarimt_receipt_delivered?: boolean
          ebarimt_status?: string | null
          id?: string
          organization_id?: string | null
          phone?: string | null
          quick_assessment_id?: string | null
          service?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_quick_assessment_id_fkey"
            columns: ["quick_assessment_id"]
            isOneToOne: true
            referencedRelation: "quick_assessments"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string
          id: string
          member_role: string
          organization_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          member_role?: string
          organization_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          member_role?: string
          organization_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          benchmark_consent: boolean
          business_type: string
          consultant_id: string | null
          created_at: string
          created_by: string
          id: string
          location: string | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          benchmark_consent?: boolean
          business_type?: string
          consultant_id?: string | null
          created_at?: string
          created_by?: string
          id?: string
          location?: string | null
          name: string
          updated_at?: string
        }
        Update: {
          benchmark_consent?: boolean
          business_type?: string
          consultant_id?: string | null
          created_at?: string
          created_by?: string
          id?: string
          location?: string | null
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organizations_consultant_id_fkey"
            columns: ["consultant_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          currency: string
          expires_at: string | null
          id: string
          invoice_payload: Json | null
          order_id: string
          organization_id: string | null
          paid_at: string | null
          provider: string
          provider_reference: string | null
          provider_status: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          expires_at?: string | null
          id?: string
          invoice_payload?: Json | null
          order_id: string
          organization_id?: string | null
          paid_at?: string | null
          provider?: string
          provider_reference?: string | null
          provider_status?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          expires_at?: string | null
          id?: string
          invoice_payload?: Json | null
          order_id?: string
          organization_id?: string | null
          paid_at?: string | null
          provider?: string
          provider_reference?: string | null
          provider_status?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          email: string | null
          id: string
          phone: string | null
          preferred_language: string
          updated_at: string
          work_email: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          id: string
          phone?: string | null
          preferred_language?: string
          updated_at?: string
          work_email?: string | null
        }
        Update: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          phone?: string | null
          preferred_language?: string
          updated_at?: string
          work_email?: string | null
        }
        Relationships: []
      }
      quick_assessment_answers: {
        Row: {
          answer_option: string | null
          answer_score: number
          answered_at: string
          assessment_id: string
          created_at: string
          criterion_id: string
          id: string
          scoring_version: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer_option?: string | null
          answer_score: number
          answered_at?: string
          assessment_id: string
          created_at?: string
          criterion_id: string
          id?: string
          scoring_version: string
          updated_at?: string
        }
        Update: {
          answer_option?: string | null
          answer_score?: number
          answered_at?: string
          assessment_id?: string
          created_at?: string
          criterion_id?: string
          id?: string
          scoring_version?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quick_assessment_answers_assessment_id_scoring_version_fkey"
            columns: ["assessment_id", "scoring_version"]
            isOneToOne: false
            referencedRelation: "quick_assessments"
            referencedColumns: ["id", "scoring_version"]
          },
          {
            foreignKeyName: "quick_assessment_answers_criterion_id_scoring_version_fkey"
            columns: ["criterion_id", "scoring_version"]
            isOneToOne: false
            referencedRelation: "quick_scoring_criteria"
            referencedColumns: ["id", "scoring_version"]
          },
        ]
      }
      quick_assessments: {
        Row: {
          branch_count: number | null
          business_name: string
          business_type: string
          completed_at: string | null
          created_at: string
          current_question: number
          customer_email: string | null
          customer_name: string | null
          customer_phone: string | null
          employee_count: number | null
          id: string
          language: string
          location: string | null
          organization_id: string | null
          payment_status: string
          phone_verified_at: string | null
          privacy_consent_at: string | null
          report_consent_at: string | null
          report_email_token_expires_at: string | null
          report_email_token_hash: string | null
          report_email_verified_at: string | null
          resume_expires_at: string | null
          resume_token_hash: string | null
          scoring_config: NonNullable<Json>
          scoring_version: string
          started_at: string
          status: string
          updated_at: string
          user_id: string | null
          verified_phone: string | null
          years_in_operation: number | null
        }
        ComputedFields: never
        Insert: {
          branch_count?: number | null
          business_name: string
          business_type: string
          completed_at?: string | null
          created_at?: string
          current_question?: number
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          employee_count?: number | null
          id?: string
          language?: string
          location?: string | null
          organization_id?: string | null
          payment_status?: string
          phone_verified_at?: string | null
          privacy_consent_at?: string | null
          report_consent_at?: string | null
          report_email_token_expires_at?: string | null
          report_email_token_hash?: string | null
          report_email_verified_at?: string | null
          resume_expires_at?: string | null
          resume_token_hash?: string | null
          scoring_config?: NonNullable<Json>
          scoring_version?: string
          started_at?: string
          status?: string
          updated_at?: string
          user_id?: string | null
          verified_phone?: string | null
          years_in_operation?: number | null
        }
        Update: {
          branch_count?: number | null
          business_name?: string
          business_type?: string
          completed_at?: string | null
          created_at?: string
          current_question?: number
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          employee_count?: number | null
          id?: string
          language?: string
          location?: string | null
          organization_id?: string | null
          payment_status?: string
          phone_verified_at?: string | null
          privacy_consent_at?: string | null
          report_consent_at?: string | null
          report_email_token_expires_at?: string | null
          report_email_token_hash?: string | null
          report_email_verified_at?: string | null
          resume_expires_at?: string | null
          resume_token_hash?: string | null
          scoring_config?: NonNullable<Json>
          scoring_version?: string
          started_at?: string
          status?: string
          updated_at?: string
          user_id?: string | null
          verified_phone?: string | null
          years_in_operation?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "quick_assessments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quick_assessments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quick_email_logs: {
        Row: {
          assessment_id: string
          created_at: string
          email_masked: string | null
          failure_reason: string | null
          id: string
          idempotency_key: string
          kind: string
          order_id: string | null
          provider_message_id: string | null
          retry_count: number
          sent_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          created_at?: string
          email_masked?: string | null
          failure_reason?: string | null
          id?: string
          idempotency_key: string
          kind: string
          order_id?: string | null
          provider_message_id?: string | null
          retry_count?: number
          sent_at?: string | null
          status: string
          updated_at?: string
        }
        Update: {
          assessment_id?: string
          created_at?: string
          email_masked?: string | null
          failure_reason?: string | null
          id?: string
          idempotency_key?: string
          kind?: string
          order_id?: string | null
          provider_message_id?: string | null
          retry_count?: number
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quick_email_logs_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "quick_assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quick_email_logs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      quick_product_settings: {
        Row: {
          category_weights: NonNullable<Json>
          currency: string
          id: boolean
          price: number
          recipient_name: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          category_weights: NonNullable<Json>
          currency?: string
          id?: boolean
          price?: number
          recipient_name?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          category_weights?: NonNullable<Json>
          currency?: string
          id?: boolean
          price?: number
          recipient_name?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quick_product_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quick_public_rate_limits: {
        Row: {
          key: string
          request_count: number
          window_start: string
        }
        ComputedFields: never
        Insert: {
          key: string
          request_count: number
          window_start: string
        }
        Update: {
          key?: string
          request_count?: number
          window_start?: string
        }
        Relationships: []
      }
      quick_report_records: {
        Row: {
          assessment_id: string
          created_at: string
          email_attempts: number
          email_last_error: string | null
          email_lease_expires_at: string | null
          email_provider_message_id: string | null
          email_resend_count: number
          email_resend_window_at: string | null
          email_sent_at: string | null
          email_status: string
          generated_at: string | null
          generation_attempts: number
          id: string
          last_error: string | null
          report_content: Json | null
          report_status: string
          report_storage_path: string | null
          report_version: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          created_at?: string
          email_attempts?: number
          email_last_error?: string | null
          email_lease_expires_at?: string | null
          email_provider_message_id?: string | null
          email_resend_count?: number
          email_resend_window_at?: string | null
          email_sent_at?: string | null
          email_status?: string
          generated_at?: string | null
          generation_attempts?: number
          id?: string
          last_error?: string | null
          report_content?: Json | null
          report_status?: string
          report_storage_path?: string | null
          report_version: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          assessment_id?: string
          created_at?: string
          email_attempts?: number
          email_last_error?: string | null
          email_lease_expires_at?: string | null
          email_provider_message_id?: string | null
          email_resend_count?: number
          email_resend_window_at?: string | null
          email_sent_at?: string | null
          email_status?: string
          generated_at?: string | null
          generation_attempts?: number
          id?: string
          last_error?: string | null
          report_content?: Json | null
          report_status?: string
          report_storage_path?: string | null
          report_version?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quick_report_records_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "quick_assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quick_report_records_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quick_report_recovery_controls: {
        Row: {
          id: boolean
          last_outcome: string | null
          lease_expires_at: string | null
          lease_token: string | null
          next_run_at: string | null
          paused_reason: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          last_outcome?: string | null
          lease_expires_at?: string | null
          lease_token?: string | null
          next_run_at?: string | null
          paused_reason?: string | null
          updated_at?: string
        }
        Update: {
          id?: boolean
          last_outcome?: string | null
          lease_expires_at?: string | null
          lease_token?: string | null
          next_run_at?: string | null
          paused_reason?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      quick_score_results: {
        Row: {
          assessment_id: string
          calculated_at: string
          calculation_version: string
          category_scores: NonNullable<Json>
          created_at: string
          id: string
          maturity_level: string
          total_score: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          calculated_at?: string
          calculation_version: string
          category_scores: NonNullable<Json>
          created_at?: string
          id?: string
          maturity_level: string
          total_score: number
          updated_at?: string
        }
        Update: {
          assessment_id?: string
          calculated_at?: string
          calculation_version?: string
          category_scores?: NonNullable<Json>
          created_at?: string
          id?: string
          maturity_level?: string
          total_score?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quick_score_results_assessment_id_calculation_version_fkey"
            columns: ["assessment_id", "calculation_version"]
            isOneToOne: false
            referencedRelation: "quick_assessments"
            referencedColumns: ["id", "scoring_version"]
          },
        ]
      }
      quick_scoring_categories: {
        Row: {
          category_code: string
          created_at: string
          description_mn: string
          display_order: number
          expected_criteria: number
          id: string
          is_active: boolean
          name_en: string
          name_mn: string
          scoring_version: string
          updated_at: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          category_code: string
          created_at?: string
          description_mn: string
          display_order: number
          expected_criteria: number
          id?: string
          is_active?: boolean
          name_en: string
          name_mn: string
          scoring_version: string
          updated_at?: string
          weight: number
        }
        Update: {
          category_code?: string
          created_at?: string
          description_mn?: string
          display_order?: number
          expected_criteria?: number
          id?: string
          is_active?: boolean
          name_en?: string
          name_mn?: string
          scoring_version?: string
          updated_at?: string
          weight?: number
        }
        Relationships: []
      }
      quick_scoring_criteria: {
        Row: {
          category_id: string
          created_at: string
          criterion_code: string
          display_order: number
          explanation_mn: string
          id: string
          is_active: boolean
          question_mn: string
          scoring_guidance: NonNullable<Json>
          scoring_version: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          criterion_code: string
          display_order: number
          explanation_mn: string
          id?: string
          is_active?: boolean
          question_mn: string
          scoring_guidance: NonNullable<Json>
          scoring_version: string
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          criterion_code?: string
          display_order?: number
          explanation_mn?: string
          id?: string
          is_active?: boolean
          question_mn?: string
          scoring_guidance?: NonNullable<Json>
          scoring_version?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quick_scoring_criteria_category_id_scoring_version_fkey"
            columns: ["category_id", "scoring_version"]
            isOneToOne: false
            referencedRelation: "quick_scoring_categories"
            referencedColumns: ["id", "scoring_version"]
          },
        ]
      }
      recommendations: {
        Row: {
          assessment_id: string
          content: NonNullable<Json>
          created_at: string
          id: string
          model: string | null
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          content: NonNullable<Json>
          created_at?: string
          id?: string
          model?: string | null
          organization_id: string
        }
        Update: {
          assessment_id?: string
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          model?: string | null
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recommendations_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recommendations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      score_results: {
        Row: {
          assessment_id: string
          category_scores: NonNullable<Json>
          coverage: number | null
          kpis: NonNullable<Json>
          organization_id: string
          overall: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assessment_id: string
          category_scores?: NonNullable<Json>
          coverage?: number | null
          kpis?: NonNullable<Json>
          organization_id: string
          overall?: number | null
          updated_at?: string
        }
        Update: {
          assessment_id?: string
          category_scores?: NonNullable<Json>
          coverage?: number | null
          kpis?: NonNullable<Json>
          organization_id?: string
          overall?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "score_results_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: true
            referencedRelation: "assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_results_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      scoring_versions: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          version: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          version: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          version?: string
        }
        Relationships: []
      }
      uploaded_documents: {
        Row: {
          assessment_id: string | null
          created_at: string
          file_name: string
          id: string
          organization_id: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          assessment_id?: string | null
          created_at?: string
          file_name: string
          id?: string
          organization_id: string
          storage_path: string
        }
        Update: {
          assessment_id?: string | null
          created_at?: string
          file_name?: string
          id?: string
          organization_id?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "uploaded_documents_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "uploaded_documents_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accessible_org_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      acquire_quick_report_recovery: {
        Args: { _token: string }
        Returns: boolean
      }
      benchmark_summary: {
        Args: { _business_type: string; _location?: string; _period?: string }
        Returns: {
          average: number
          metric: string
          observations: number
        }[]
      }
      can_access_consulting_project: {
        Args: { _lead_id: string; _organization_id: string }
        Returns: boolean
      }
      can_access_crm_lead: {
        Args: { _organization_id: string; _project_owner: string }
        Returns: boolean
      }
      claim_quick_report: { Args: { _assessment_id: string }; Returns: boolean }
      claim_quick_report_email: {
        Args: { _assessment_id: string; _resend?: boolean }
        Returns: Json
      }
      complete_quick_public_assessment: {
        Args: { _payload: Json }
        Returns: string
      }
      create_quick_public_assessment: {
        Args: { _token_hash: string }
        Returns: string
      }
      editable_org_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      get_organization_contacts: {
        Args: { _organization_id: string }
        Returns: {
          display_name: string
          membership_role: string
          user_id: string
          work_email: string
        }[]
      }
      get_quick_public_assessment: {
        Args: { _id: string; _token_hash: string }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      managed_org_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      quick_admin_metrics: { Args: Record<PropertyKey, never>; Returns: Json }
      quick_assert_version: { Args: { _version: string }; Returns: undefined }
      quick_authorized_org_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      quick_maturity_level: { Args: { _score: number }; Returns: string }
      quick_public_rate_limit: {
        Args: { _key: string; _limit: number; _window_seconds: number }
        Returns: boolean
      }
      quick_v2_maturity_level: { Args: { _score: number }; Returns: string }
      ratio_value: {
        Args: { a: number; b: number; m?: number }
        Returns: number
      }
      record_quick_payment_verification: {
        Args: { _payload: Json }
        Returns: string
      }
      replace_quick_expired_invoice: {
        Args: { _payload: Json }
        Returns: string
      }
      save_assessment_bundle: { Args: { _payload: Json }; Returns: string }
      save_quick_assessment: { Args: { _payload: Json }; Returns: string }
      save_quick_public_answer: { Args: { _payload: Json }; Returns: number }
    }
    Enums: {
      app_role: "super_admin" | "consultant" | "business_owner" | "staff"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["super_admin", "consultant", "business_owner", "staff"],
    },
  },
} as const
