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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: Database["public"]["Enums"]["audit_action"]
          changed_fields: string[] | null
          created_at: string
          department: string | null
          hospital_unit_id: string | null
          id: string
          ip_address: unknown
          new_data: Json | null
          old_data: Json | null
          record_id: string | null
          session_id: string | null
          state_id: string | null
          table_name: string
          user_agent: string | null
          user_email: string | null
          user_id: string | null
          user_role: string | null
        }
        ComputedFields: never
        Insert: {
          action: Database["public"]["Enums"]["audit_action"]
          changed_fields?: string[] | null
          created_at?: string
          department?: string | null
          hospital_unit_id?: string | null
          id?: string
          ip_address?: unknown
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          session_id?: string | null
          state_id?: string | null
          table_name: string
          user_agent?: string | null
          user_email?: string | null
          user_id?: string | null
          user_role?: string | null
        }
        Update: {
          action?: Database["public"]["Enums"]["audit_action"]
          changed_fields?: string[] | null
          created_at?: string
          department?: string | null
          hospital_unit_id?: string | null
          id?: string
          ip_address?: unknown
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string | null
          session_id?: string | null
          state_id?: string | null
          table_name?: string
          user_agent?: string | null
          user_email?: string | null
          user_id?: string | null
          user_role?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_hospital_unit_id_fkey"
            columns: ["hospital_unit_id"]
            isOneToOne: false
            referencedRelation: "hospital_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      bed_allocation_requests: {
        Row: {
          accommodation_type: string | null
          bed_released_at: string | null
          bed_released_by: string | null
          created_at: string
          department: string
          diagnosis: string | null
          hospital_unit_id: string
          hotelaria_released_at: string | null
          hotelaria_released_by: string | null
          hotelaria_requested_at: string | null
          id: string
          is_isolation: boolean
          non_compliance_reason: string | null
          patient_id: string | null
          patient_name: string | null
          rejection_reason: string | null
          requested_bed: string | null
          requested_by: string | null
          requested_sector: string
          requesting_doctor_name: string | null
          requesting_office_number: string | null
          requesting_sector: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sequence_number: number
          state_id: string
          status: string
          transfer_completed_at: string | null
          transfer_started_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accommodation_type?: string | null
          bed_released_at?: string | null
          bed_released_by?: string | null
          created_at?: string
          department?: string
          diagnosis?: string | null
          hospital_unit_id: string
          hotelaria_released_at?: string | null
          hotelaria_released_by?: string | null
          hotelaria_requested_at?: string | null
          id?: string
          is_isolation?: boolean
          non_compliance_reason?: string | null
          patient_id?: string | null
          patient_name?: string | null
          rejection_reason?: string | null
          requested_bed?: string | null
          requested_by?: string | null
          requested_sector: string
          requesting_doctor_name?: string | null
          requesting_office_number?: string | null
          requesting_sector?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sequence_number?: number
          state_id: string
          status?: string
          transfer_completed_at?: string | null
          transfer_started_at?: string | null
          updated_at?: string
        }
        Update: {
          accommodation_type?: string | null
          bed_released_at?: string | null
          bed_released_by?: string | null
          created_at?: string
          department?: string
          diagnosis?: string | null
          hospital_unit_id?: string
          hotelaria_released_at?: string | null
          hotelaria_released_by?: string | null
          hotelaria_requested_at?: string | null
          id?: string
          is_isolation?: boolean
          non_compliance_reason?: string | null
          patient_id?: string | null
          patient_name?: string | null
          rejection_reason?: string | null
          requested_bed?: string | null
          requested_by?: string | null
          requested_sector?: string
          requesting_doctor_name?: string | null
          requesting_office_number?: string | null
          requesting_sector?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sequence_number?: number
          state_id?: string
          status?: string
          transfer_completed_at?: string | null
          transfer_started_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bed_allocation_requests_hospital_unit_id_fkey"
            columns: ["hospital_unit_id"]
            isOneToOne: false
            referencedRelation: "hospital_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bed_allocation_requests_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bed_allocation_requests_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      bed_lifecycle_events: {
        Row: {
          bed_number: string
          created_at: string
          cycle_id: string | null
          department: string | null
          event_at: string
          event_type: string
          hospital_unit_id: string
          id: string
          notes: string | null
          patient_id: string | null
          patient_name: string | null
          registered_by: string | null
          registered_by_name: string | null
          sector: string | null
          state_id: string
        }
        ComputedFields: never
        Insert: {
          bed_number: string
          created_at?: string
          cycle_id?: string | null
          department?: string | null
          event_at?: string
          event_type: string
          hospital_unit_id: string
          id?: string
          notes?: string | null
          patient_id?: string | null
          patient_name?: string | null
          registered_by?: string | null
          registered_by_name?: string | null
          sector?: string | null
          state_id: string
        }
        Update: {
          bed_number?: string
          created_at?: string
          cycle_id?: string | null
          department?: string | null
          event_at?: string
          event_type?: string
          hospital_unit_id?: string
          id?: string
          notes?: string | null
          patient_id?: string | null
          patient_name?: string | null
          registered_by?: string | null
          registered_by_name?: string | null
          sector?: string | null
          state_id?: string
        }
        Relationships: []
      }
      bed_requests: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          accepted_by_name: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          clinical_summary: string | null
          completed_at: string | null
          created_at: string
          destination_bed: string | null
          destination_sector: string | null
          hospital_unit_id: string
          id: string
          notes: string | null
          origin_bed: string | null
          origin_sector: string | null
          patient_age: string | null
          patient_id: string | null
          patient_name: string
          priority: string
          request_type: string
          requested_by: string | null
          requested_by_name: string | null
          started_at: string | null
          state_id: string
          status: string
          target_bed_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          accepted_by_name?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          clinical_summary?: string | null
          completed_at?: string | null
          created_at?: string
          destination_bed?: string | null
          destination_sector?: string | null
          hospital_unit_id: string
          id?: string
          notes?: string | null
          origin_bed?: string | null
          origin_sector?: string | null
          patient_age?: string | null
          patient_id?: string | null
          patient_name: string
          priority?: string
          request_type: string
          requested_by?: string | null
          requested_by_name?: string | null
          started_at?: string | null
          state_id: string
          status?: string
          target_bed_id?: string | null
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          accepted_by_name?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          clinical_summary?: string | null
          completed_at?: string | null
          created_at?: string
          destination_bed?: string | null
          destination_sector?: string | null
          hospital_unit_id?: string
          id?: string
          notes?: string | null
          origin_bed?: string | null
          origin_sector?: string | null
          patient_age?: string | null
          patient_id?: string | null
          patient_name?: string
          priority?: string
          request_type?: string
          requested_by?: string | null
          requested_by_name?: string | null
          started_at?: string | null
          state_id?: string
          status?: string
          target_bed_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bed_requests_target_bed_id_fkey"
            columns: ["target_bed_id"]
            isOneToOne: false
            referencedRelation: "managed_beds"
            referencedColumns: ["id"]
          },
        ]
      }
      bed_sla_configs: {
        Row: {
          created_at: string
          hospital_unit_id: string
          id: string
          sector: string
          sla_minutes: number
          stage: string
          state_id: string
          updated_at: string
          warning_pct: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hospital_unit_id: string
          id?: string
          sector: string
          sla_minutes?: number
          stage: string
          state_id: string
          updated_at?: string
          warning_pct?: number
        }
        Update: {
          created_at?: string
          hospital_unit_id?: string
          id?: string
          sector?: string
          sla_minutes?: number
          stage?: string
          state_id?: string
          updated_at?: string
          warning_pct?: number
        }
        Relationships: []
      }
      chest_pain_protocols: {
        Row: {
          arrival_date: string | null
          arrival_time: string | null
          associated_symptoms: string | null
          attendance_number: string | null
          balloon_date: string | null
          balloon_time: string | null
          birth_date: string | null
          created_at: string
          created_by: string | null
          deletion_reason: string | null
          destination: string | null
          destination_date: string | null
          destination_time: string | null
          ecg_date: string | null
          ecg_findings: string | null
          ecg_new_lbbb: boolean | null
          ecg_normal: boolean | null
          ecg_st_depression: boolean | null
          ecg_st_elevation: boolean | null
          ecg_t_inversion: boolean | null
          ecg_time: string | null
          fibrinolytic_date: string | null
          fibrinolytic_drug: string | null
          fibrinolytic_time: string | null
          heart_age: number | null
          heart_ecg: number | null
          heart_history: number | null
          heart_risk_factors: number | null
          heart_risk_level: string | null
          heart_total: number | null
          heart_troponin: number | null
          hospital: string | null
          hospital_unit_id: string
          id: string
          is_stemi: boolean | null
          killip_class: string | null
          notes: string | null
          opening_date: string | null
          opening_time: string | null
          outcome: string | null
          outcome_date: string | null
          outcome_time: string | null
          pain_classification: string | null
          pain_duration: string | null
          pain_irradiation: string | null
          pain_location: string | null
          pain_onset_date: string | null
          pain_onset_time: string | null
          pain_relieving_factors: string | null
          pain_triggering_factors: string | null
          patient_id: string | null
          patient_name: string
          patient_weight: number | null
          reperfusion_strategy: string | null
          responsible_name: string | null
          state_id: string
          therapy_aas: boolean | null
          therapy_betablocker: boolean | null
          therapy_clopidogrel: boolean | null
          therapy_heparin: boolean | null
          therapy_morphine: boolean | null
          therapy_nitrate: boolean | null
          therapy_oxygen: boolean | null
          therapy_statin: boolean | null
          troponin_0h_date: string | null
          troponin_0h_time: string | null
          troponin_0h_value: number | null
          troponin_3h_date: string | null
          troponin_3h_time: string | null
          troponin_3h_value: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          arrival_date?: string | null
          arrival_time?: string | null
          associated_symptoms?: string | null
          attendance_number?: string | null
          balloon_date?: string | null
          balloon_time?: string | null
          birth_date?: string | null
          created_at?: string
          created_by?: string | null
          deletion_reason?: string | null
          destination?: string | null
          destination_date?: string | null
          destination_time?: string | null
          ecg_date?: string | null
          ecg_findings?: string | null
          ecg_new_lbbb?: boolean | null
          ecg_normal?: boolean | null
          ecg_st_depression?: boolean | null
          ecg_st_elevation?: boolean | null
          ecg_t_inversion?: boolean | null
          ecg_time?: string | null
          fibrinolytic_date?: string | null
          fibrinolytic_drug?: string | null
          fibrinolytic_time?: string | null
          heart_age?: number | null
          heart_ecg?: number | null
          heart_history?: number | null
          heart_risk_factors?: number | null
          heart_risk_level?: string | null
          heart_total?: number | null
          heart_troponin?: number | null
          hospital?: string | null
          hospital_unit_id: string
          id?: string
          is_stemi?: boolean | null
          killip_class?: string | null
          notes?: string | null
          opening_date?: string | null
          opening_time?: string | null
          outcome?: string | null
          outcome_date?: string | null
          outcome_time?: string | null
          pain_classification?: string | null
          pain_duration?: string | null
          pain_irradiation?: string | null
          pain_location?: string | null
          pain_onset_date?: string | null
          pain_onset_time?: string | null
          pain_relieving_factors?: string | null
          pain_triggering_factors?: string | null
          patient_id?: string | null
          patient_name: string
          patient_weight?: number | null
          reperfusion_strategy?: string | null
          responsible_name?: string | null
          state_id: string
          therapy_aas?: boolean | null
          therapy_betablocker?: boolean | null
          therapy_clopidogrel?: boolean | null
          therapy_heparin?: boolean | null
          therapy_morphine?: boolean | null
          therapy_nitrate?: boolean | null
          therapy_oxygen?: boolean | null
          therapy_statin?: boolean | null
          troponin_0h_date?: string | null
          troponin_0h_time?: string | null
          troponin_0h_value?: number | null
          troponin_3h_date?: string | null
          troponin_3h_time?: string | null
          troponin_3h_value?: number | null
          updated_at?: string
        }
        Update: {
          arrival_date?: string | null
          arrival_time?: string | null
          associated_symptoms?: string | null
          attendance_number?: string | null
          balloon_date?: string | null
          balloon_time?: string | null
          birth_date?: string | null
          created_at?: string
          created_by?: string | null
          deletion_reason?: string | null
          destination?: string | null
          destination_date?: string | null
          destination_time?: string | null
          ecg_date?: string | null
          ecg_findings?: string | null
          ecg_new_lbbb?: boolean | null
          ecg_normal?: boolean | null
          ecg_st_depression?: boolean | null
          ecg_st_elevation?: boolean | null
          ecg_t_inversion?: boolean | null
          ecg_time?: string | null
          fibrinolytic_date?: string | null
          fibrinolytic_drug?: string | null
          fibrinolytic_time?: string | null
          heart_age?: number | null
          heart_ecg?: number | null
          heart_history?: number | null
          heart_risk_factors?: number | null
          heart_risk_level?: string | null
          heart_total?: number | null
          heart_troponin?: number | null
          hospital?: string | null
          hospital_unit_id?: string
          id?: string
          is_stemi?: boolean | null
          killip_class?: string | null
          notes?: string | null
          opening_date?: string | null
          opening_time?: string | null
          outcome?: string | null
          outcome_date?: string | null
          outcome_time?: string | null
          pain_classification?: string | null
          pain_duration?: string | null
          pain_irradiation?: string | null
          pain_location?: string | null
          pain_onset_date?: string | null
          pain_onset_time?: string | null
          pain_relieving_factors?: string | null
          pain_triggering_factors?: string | null
          patient_id?: string | null
          patient_name?: string
          patient_weight?: number | null
          reperfusion_strategy?: string | null
          responsible_name?: string | null
          state_id?: string
          therapy_aas?: boolean | null
          therapy_betablocker?: boolean | null
          therapy_clopidogrel?: boolean | null
          therapy_heparin?: boolean | null
          therapy_morphine?: boolean | null
          therapy_nitrate?: boolean | null
          therapy_oxygen?: boolean | null
          therapy_statin?: boolean | null
          troponin_0h_date?: string | null
          troponin_0h_time?: string | null
          troponin_0h_value?: number | null
          troponin_3h_date?: string | null
          troponin_3h_time?: string | null
          troponin_3h_value?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      clinicus_access: {
        Row: {
          created_at: string
          enabled: boolean
          enabled_by: string | null
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          enabled_by?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          enabled_by?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      conduct_history: {
        Row: {
          changed_by: string | null
          changed_by_email: string | null
          created_at: string
          department: string
          field_name: string
          hospital_unit_id: string
          id: string
          new_value: string | null
          old_value: string | null
          patient_id: string
          state_id: string
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          changed_by_email?: string | null
          created_at?: string
          department?: string
          field_name: string
          hospital_unit_id: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          patient_id: string
          state_id: string
        }
        Update: {
          changed_by?: string | null
          changed_by_email?: string | null
          created_at?: string
          department?: string
          field_name?: string
          hospital_unit_id?: string
          id?: string
          new_value?: string | null
          old_value?: string | null
          patient_id?: string
          state_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conduct_history_hospital_unit_id_fkey"
            columns: ["hospital_unit_id"]
            isOneToOne: false
            referencedRelation: "hospital_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduct_history_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conduct_history_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_medical_codes: {
        Row: {
          category: string
          code: string
          created_at: string
          created_by: string | null
          created_by_email: string | null
          hospital_unit_id: string
          id: string
          name: string
          state_id: string
          system_description: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          code: string
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          hospital_unit_id: string
          id?: string
          name: string
          state_id: string
          system_description?: string | null
          updated_at?: string
        }
        Update: {
          category?: string
          code?: string
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          hospital_unit_id?: string
          id?: string
          name?: string
          state_id?: string
          system_description?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      data_requests: {
        Row: {
          created_at: string
          export_expires_at: string | null
          export_url: string | null
          id: string
          notes: string | null
          processed_at: string | null
          processed_by: string | null
          request_type: string
          requested_at: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          export_expires_at?: string | null
          export_url?: string | null
          id?: string
          notes?: string | null
          processed_at?: string | null
          processed_by?: string | null
          request_type: string
          requested_at?: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          export_expires_at?: string | null
          export_url?: string | null
          id?: string
          notes?: string | null
          processed_at?: string | null
          processed_by?: string | null
          request_type?: string
          requested_at?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      data_retention_policies: {
        Row: {
          created_at: string
          description: string | null
          id: string
          legal_basis: string | null
          retention_years: number
          table_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          legal_basis?: string | null
          retention_years?: number
          table_name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          legal_basis?: string | null
          retention_years?: number
          table_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      death_reviews: {
        Row: {
          belongings_removal_at: string | null
          belongings_removal_by: string | null
          belongings_removal_done: boolean
          chart_finalized_at: string | null
          chart_finalized_by: string | null
          chart_finalized_done: boolean
          completed_at: string | null
          created_at: string
          created_by: string | null
          death_certificate_at: string | null
          death_certificate_by: string | null
          death_certificate_done: boolean
          department: string
          family_notified_at: string | null
          family_notified_by: string | null
          family_notified_done: boolean
          hospital_unit_id: string
          id: string
          notes: string | null
          patient_bed: string
          patient_movement_id: string | null
          patient_name: string
          patient_sector: string | null
          state_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          belongings_removal_at?: string | null
          belongings_removal_by?: string | null
          belongings_removal_done?: boolean
          chart_finalized_at?: string | null
          chart_finalized_by?: string | null
          chart_finalized_done?: boolean
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          death_certificate_at?: string | null
          death_certificate_by?: string | null
          death_certificate_done?: boolean
          department?: string
          family_notified_at?: string | null
          family_notified_by?: string | null
          family_notified_done?: boolean
          hospital_unit_id: string
          id?: string
          notes?: string | null
          patient_bed: string
          patient_movement_id?: string | null
          patient_name: string
          patient_sector?: string | null
          state_id: string
          updated_at?: string
        }
        Update: {
          belongings_removal_at?: string | null
          belongings_removal_by?: string | null
          belongings_removal_done?: boolean
          chart_finalized_at?: string | null
          chart_finalized_by?: string | null
          chart_finalized_done?: boolean
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          death_certificate_at?: string | null
          death_certificate_by?: string | null
          death_certificate_done?: boolean
          department?: string
          family_notified_at?: string | null
          family_notified_by?: string | null
          family_notified_done?: boolean
          hospital_unit_id?: string
          id?: string
          notes?: string | null
          patient_bed?: string
          patient_movement_id?: string | null
          patient_name?: string
          patient_sector?: string | null
          state_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      dhd_patients: {
        Row: {
          created_at: string
          created_by: string | null
          department: string
          dhd_report: string | null
          diagnosis: string | null
          end_date: string | null
          hospital_unit_id: string
          id: string
          medication_days: Json | null
          medication_schedule: string | null
          patient_age: string | null
          patient_name: string
          start_date: string
          state_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          department?: string
          dhd_report?: string | null
          diagnosis?: string | null
          end_date?: string | null
          hospital_unit_id: string
          id?: string
          medication_days?: Json | null
          medication_schedule?: string | null
          patient_age?: string | null
          patient_name: string
          start_date: string
          state_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          department?: string
          dhd_report?: string | null
          diagnosis?: string | null
          end_date?: string | null
          hospital_unit_id?: string
          id?: string
          medication_days?: Json | null
          medication_schedule?: string | null
          patient_age?: string | null
          patient_name?: string
          start_date?: string
          state_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dhd_patients_hospital_unit_id_fkey"
            columns: ["hospital_unit_id"]
            isOneToOne: false
            referencedRelation: "hospital_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dhd_patients_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      examinus_ai_queries: {
        Row: {
          clinical_context: string | null
          created_at: string
          created_by: string
          created_by_name: string | null
          department: string | null
          hospital_unit_id: string | null
          id: string
          mode: string
          patient_bed: string | null
          patient_id: string | null
          prompt: string
          response: string
        }
        ComputedFields: never
        Insert: {
          clinical_context?: string | null
          created_at?: string
          created_by: string
          created_by_name?: string | null
          department?: string | null
          hospital_unit_id?: string | null
          id?: string
          mode: string
          patient_bed?: string | null
          patient_id?: string | null
          prompt: string
          response: string
        }
        Update: {
          clinical_context?: string | null
          created_at?: string
          created_by?: string
          created_by_name?: string | null
          department?: string | null
          hospital_unit_id?: string | null
          id?: string
          mode?: string
          patient_bed?: string | null
          patient_id?: string | null
          prompt?: string
          response?: string
        }
        Relationships: [
          {
            foreignKeyName: "examinus_ai_queries_hospital_unit_id_fkey"
            columns: ["hospital_unit_id"]
            isOneToOne: false
            referencedRelation: "hospital_units"
            referencedColumns: ["id"]
          },
        ]
      }
      hospital_files: {
        Row: {
          created_at: string
          description: string | null
          file_name: string
          hospital_unit_id: string
          id: string
          mime_type: string | null
          size_bytes: number
          state_id: string
          storage_path: string
          tags: string[] | null
          updated_at: string
          uploaded_by: string
          uploaded_by_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          file_name: string
          hospital_unit_id: string
          id?: string
          mime_type?: string | null
          size_bytes?: number
          state_id: string
          storage_path: string
          tags?: string[] | null
          updated_at?: string
          uploaded_by: string
          uploaded_by_name?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          file_name?: string
          hospital_unit_id?: string
          id?: string
          mime_type?: string | null
          size_bytes?: number
          state_id?: string
          storage_path?: string
          tags?: string[] | null
          updated_at?: string
          uploaded_by?: string
          uploaded_by_name?: string | null
        }
        Relationships: []
      }
      hospital_units: {
        Row: {
          address: string | null
          created_at: string
          id: string
          name: string
          state_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          id?: string
          name: string
          state_id: string
        }
        Update: {
          address?: string | null
          created_at?: string
          id?: string
          name?: string
          state_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hospital_units_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      institution_branding: {
        Row: {
          abbreviation: string
          accent_color: string | null
          created_at: string
          hospital_unit_id: string
          id: string
          logo_url: string | null
          primary_color: string | null
          secondary_color: string | null
          tagline: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          abbreviation: string
          accent_color?: string | null
          created_at?: string
          hospital_unit_id: string
          id?: string
          logo_url?: string | null
          primary_color?: string | null
          secondary_color?: string | null
          tagline?: string | null
          updated_at?: string
        }
        Update: {
          abbreviation?: string
          accent_color?: string | null
          created_at?: string
          hospital_unit_id?: string
          id?: string
          logo_url?: string | null
          primary_color?: string | null
          secondary_color?: string | null
          tagline?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "institution_branding_hospital_unit_id_fkey"
            columns: ["hospital_unit_id"]
            isOneToOne: true
            referencedRelation: "hospital_units"
            referencedColumns: ["id"]
          },
        ]
      }
      internment_requests: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          department: string
          destination: string
          hospital_unit_id: string
          id: string
          patient_age: number | null
          patient_name: string
          patient_record: string | null
          patient_sex: string | null
          state_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          department?: string
          destination: string
          hospital_unit_id: string
          id?: string
          patient_age?: number | null
          patient_name: string
          patient_record?: string | null
          patient_sex?: string | null
          state_id: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          department?: string
          destination?: string
          hospital_unit_id?: string
          id?: string
          patient_age?: number | null
          patient_name?: string
          patient_record?: string | null
          patient_sex?: string | null
          state_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "internment_requests_hospital_unit_id_fkey"
            columns: ["hospital_unit_id"]
            isOneToOne: false
            referencedRelation: "hospital_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "internment_requests_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      managed_beds: {
        Row: {
          bed_number: string
          bed_type: string
          block_reason: string | null
          created_at: string
          created_by: string | null
          current_cycle_id: string | null
          current_patient_id: string | null
          current_patient_name: string | null
          current_status: string
          hospital_unit_id: string
          id: string
          is_blocked: boolean
          notes: string | null
          sector: string
          state_id: string
          status_changed_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bed_number: string
          bed_type?: string
          block_reason?: string | null
          created_at?: string
          created_by?: string | null
          current_cycle_id?: string | null
          current_patient_id?: string | null
          current_patient_name?: string | null
          current_status?: string
          hospital_unit_id: string
          id?: string
          is_blocked?: boolean
          notes?: string | null
          sector: string
          state_id: string
          status_changed_at?: string
          updated_at?: string
        }
        Update: {
          bed_number?: string
          bed_type?: string
          block_reason?: string | null
          created_at?: string
          created_by?: string | null
          current_cycle_id?: string | null
          current_patient_id?: string | null
          current_patient_name?: string | null
          current_status?: string
          hospital_unit_id?: string
          id?: string
          is_blocked?: boolean
          notes?: string | null
          sector?: string
          state_id?: string
          status_changed_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      medical_codes: {
        Row: {
          category: string
          code: string
          created_at: string
          id: string
          name: string
          system_description: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          code: string
          created_at?: string
          id?: string
          name: string
          system_description: string
          updated_at?: string
        }
        Update: {
          category?: string
          code?: string
          created_at?: string
          id?: string
          name?: string
          system_description?: string
          updated_at?: string
        }
        Relationships: []
      }
      medical_reports: {
        Row: {
          created_at: string
          created_by: string | null
          created_by_email: string | null
          department: string
          hospital_unit_id: string
          id: string
          patient_age: string | null
          patient_bed: string | null
          patient_id: string | null
          patient_name: string
          patient_sector: string | null
          report_content: string
          state_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          department?: string
          hospital_unit_id: string
          id?: string
          patient_age?: string | null
          patient_bed?: string | null
          patient_id?: string | null
          patient_name: string
          patient_sector?: string | null
          report_content: string
          state_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          department?: string
          hospital_unit_id?: string
          id?: string
          patient_age?: string | null
          patient_bed?: string | null
          patient_id?: string | null
          patient_name?: string
          patient_sector?: string | null
          report_content?: string
          state_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "medical_reports_hospital_unit_id_fkey"
            columns: ["hospital_unit_id"]
            isOneToOne: false
            referencedRelation: "hospital_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_reports_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_reports_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      notes_reminders: {
        Row: {
          completed: boolean | null
          content: string
          created_at: string
          created_by: string | null
          department: string
          hospital_unit_id: string
          id: string
          is_active: boolean | null
          read: boolean | null
          scheduled_popup_time: string | null
          state_id: string
          type: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          completed?: boolean | null
          content: string
          created_at?: string
          created_by?: string | null
          department?: string
          hospital_unit_id: string
          id?: string
          is_active?: boolean | null
          read?: boolean | null
          scheduled_popup_time?: string | null
          state_id: string
          type: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          completed?: boolean | null
          content?: string
          created_at?: string
          created_by?: string | null
          department?: string
          hospital_unit_id?: string
          id?: string
          is_active?: boolean | null
          read?: boolean | null
          scheduled_popup_time?: string | null
          state_id?: string
          type?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notes_reminders_hospital_unit_id_fkey"
            columns: ["hospital_unit_id"]
            isOneToOne: false
            referencedRelation: "hospital_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notes_reminders_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      password_reset_requests: {
        Row: {
          created_at: string
          crm: string
          id: string
          new_password_set_at: string | null
          requested_at: string
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_notes: string | null
          status: string
          user_id: string | null
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          crm: string
          id?: string
          new_password_set_at?: string | null
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          status?: string
          user_id?: string | null
          username: string
        }
        Update: {
          created_at?: string
          crm?: string
          id?: string
          new_password_set_at?: string | null
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          status?: string
          user_id?: string | null
          username?: string
        }
        Relationships: []
      }
      patient_evolutions: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          created_by_email: string | null
          department: string
          hospital_unit_id: string
          id: string
          patient_id: string
          state_id: string
          suspended: boolean
          suspended_at: string | null
          suspended_by: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          department?: string
          hospital_unit_id: string
          id?: string
          patient_id: string
          state_id: string
          suspended?: boolean
          suspended_at?: string | null
          suspended_by?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          department?: string
          hospital_unit_id?: string
          id?: string
          patient_id?: string
          state_id?: string
          suspended?: boolean
          suspended_at?: string | null
          suspended_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patient_evolutions_hospital_unit_id_fkey"
            columns: ["hospital_unit_id"]
            isOneToOne: false
            referencedRelation: "hospital_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_evolutions_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_evolutions_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_movements: {
        Row: {
          created_at: string
          created_by: string | null
          department: string
          destination: string | null
          hospital_unit_id: string
          id: string
          movement_type: string
          notes: string | null
          patient_bed: string | null
          patient_id: string | null
          patient_name: string
          patient_sector: string | null
          patient_snapshot: Json | null
          responsible_doctor: string | null
          state_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          department?: string
          destination?: string | null
          hospital_unit_id: string
          id?: string
          movement_type: string
          notes?: string | null
          patient_bed?: string | null
          patient_id?: string | null
          patient_name: string
          patient_sector?: string | null
          patient_snapshot?: Json | null
          responsible_doctor?: string | null
          state_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          department?: string
          destination?: string | null
          hospital_unit_id?: string
          id?: string
          movement_type?: string
          notes?: string | null
          patient_bed?: string | null
          patient_id?: string | null
          patient_name?: string
          patient_sector?: string | null
          patient_snapshot?: Json | null
          responsible_doctor?: string | null
          state_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_movements_hospital_unit_id_fkey"
            columns: ["hospital_unit_id"]
            isOneToOne: false
            referencedRelation: "hospital_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_movements_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_versions: {
        Row: {
          created_at: string
          created_by: string | null
          department: string
          description: string
          hospital_unit_id: string
          id: string
          snapshot_data: NonNullable<Json>
          state_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          department?: string
          description: string
          hospital_unit_id: string
          id?: string
          snapshot_data: NonNullable<Json>
          state_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          department?: string
          description?: string
          hospital_unit_id?: string
          id?: string
          snapshot_data?: NonNullable<Json>
          state_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_versions_hospital_unit_id_fkey"
            columns: ["hospital_unit_id"]
            isOneToOne: false
            referencedRelation: "hospital_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_versions_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          admission_date: string | null
          admission_history: string | null
          age: string | null
          allocation_status: string | null
          attendance_number: string | null
          bed_maintenance_reason: string | null
          bed_maintenance_started_at: string | null
          bed_maintenance_started_by: string | null
          bed_number: string
          bed_status: string
          birth_date: string | null
          clinical_status: string | null
          cpf: string | null
          created_at: string
          created_by: string | null
          department: string
          diagnoses: string | null
          display_order: number | null
          highlighted_conducts: number[] | null
          highlighted_diagnoses: number[] | null
          highlighted_medical_history: number[] | null
          highlighted_pendencies: number[] | null
          hospital_unit_id: string
          id: string
          insurance_card_number: string | null
          insurance_company: string | null
          insurance_duration: string | null
          insurance_plan: string | null
          insurance_plan_type: string | null
          internment_notes: string | null
          internment_status: string | null
          is_door_patient: boolean | null
          is_vacant: boolean | null
          medical_history: string | null
          medical_record_number: string | null
          medical_responsibility: Json | null
          mother_name: string | null
          name: string
          patient_category: string | null
          pendencies: string | null
          psm_status: string | null
          relevant_exams: string | null
          schedule: string | null
          sector: string
          state_id: string
          transit_movement_id: string | null
          transit_started_at: string | null
          transit_target_unit: string | null
          updated_at: string
          uti_admission_date: string | null
          uti_admission_reason: string | null
          uti_allergies: string | null
          uti_diet: string | null
          uti_cultures_antibiotics: string | null
          uti_current_status: string | null
          uti_daily_conducts: string | null
          uti_devices: string | null
          uti_discharge_prediction: string | null
          uti_origin_sector: string | null
          uti_specialties: string | null
        }
        ComputedFields: never
        Insert: {
          admission_date?: string | null
          admission_history?: string | null
          age?: string | null
          allocation_status?: string | null
          attendance_number?: string | null
          bed_maintenance_reason?: string | null
          bed_maintenance_started_at?: string | null
          bed_maintenance_started_by?: string | null
          bed_number: string
          bed_status?: string
          birth_date?: string | null
          clinical_status?: string | null
          cpf?: string | null
          created_at?: string
          created_by?: string | null
          department?: string
          diagnoses?: string | null
          display_order?: number | null
          highlighted_conducts?: number[] | null
          highlighted_diagnoses?: number[] | null
          highlighted_medical_history?: number[] | null
          highlighted_pendencies?: number[] | null
          hospital_unit_id: string
          id?: string
          insurance_card_number?: string | null
          insurance_company?: string | null
          insurance_duration?: string | null
          insurance_plan?: string | null
          insurance_plan_type?: string | null
          internment_notes?: string | null
          internment_status?: string | null
          is_door_patient?: boolean | null
          is_vacant?: boolean | null
          medical_history?: string | null
          medical_record_number?: string | null
          medical_responsibility?: Json | null
          mother_name?: string | null
          name?: string
          patient_category?: string | null
          pendencies?: string | null
          psm_status?: string | null
          relevant_exams?: string | null
          schedule?: string | null
          sector: string
          state_id: string
          transit_movement_id?: string | null
          transit_started_at?: string | null
          transit_target_unit?: string | null
          updated_at?: string
          uti_admission_date?: string | null
          uti_admission_reason?: string | null
          uti_allergies?: string | null
          uti_diet?: string | null
          uti_cultures_antibiotics?: string | null
          uti_current_status?: string | null
          uti_daily_conducts?: string | null
          uti_devices?: string | null
          uti_discharge_prediction?: string | null
          uti_origin_sector?: string | null
          uti_specialties?: string | null
        }
        Update: {
          admission_date?: string | null
          admission_history?: string | null
          age?: string | null
          allocation_status?: string | null
          attendance_number?: string | null
          bed_maintenance_reason?: string | null
          bed_maintenance_started_at?: string | null
          bed_maintenance_started_by?: string | null
          bed_number?: string
          bed_status?: string
          birth_date?: string | null
          clinical_status?: string | null
          cpf?: string | null
          created_at?: string
          created_by?: string | null
          department?: string
          diagnoses?: string | null
          display_order?: number | null
          highlighted_conducts?: number[] | null
          highlighted_diagnoses?: number[] | null
          highlighted_medical_history?: number[] | null
          highlighted_pendencies?: number[] | null
          hospital_unit_id?: string
          id?: string
          insurance_card_number?: string | null
          insurance_company?: string | null
          insurance_duration?: string | null
          insurance_plan?: string | null
          insurance_plan_type?: string | null
          internment_notes?: string | null
          internment_status?: string | null
          is_door_patient?: boolean | null
          is_vacant?: boolean | null
          medical_history?: string | null
          medical_record_number?: string | null
          medical_responsibility?: Json | null
          mother_name?: string | null
          name?: string
          patient_category?: string | null
          pendencies?: string | null
          psm_status?: string | null
          relevant_exams?: string | null
          schedule?: string | null
          sector?: string
          state_id?: string
          transit_movement_id?: string | null
          transit_started_at?: string | null
          transit_target_unit?: string | null
          updated_at?: string
          uti_admission_date?: string | null
          uti_admission_reason?: string | null
          uti_allergies?: string | null
          uti_diet?: string | null
          uti_cultures_antibiotics?: string | null
          uti_current_status?: string | null
          uti_daily_conducts?: string | null
          uti_devices?: string | null
          uti_discharge_prediction?: string | null
          uti_origin_sector?: string | null
          uti_specialties?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patients_hospital_unit_id_fkey"
            columns: ["hospital_unit_id"]
            isOneToOne: false
            referencedRelation: "hospital_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          crm: string | null
          data_deletion_requested_at: string | null
          data_export_requested_at: string | null
          email: string | null
          full_name: string | null
          id: string
          phone: string | null
          specialty: string | null
          status: string
          terms_accepted_at: string | null
          terms_version: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          crm?: string | null
          data_deletion_requested_at?: string | null
          data_export_requested_at?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          phone?: string | null
          specialty?: string | null
          status?: string
          terms_accepted_at?: string | null
          terms_version?: string | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          crm?: string | null
          data_deletion_requested_at?: string | null
          data_export_requested_at?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          specialty?: string | null
          status?: string
          terms_accepted_at?: string | null
          terms_version?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      sector_bed_capacities: {
        Row: {
          bed_prefix: string
          created_at: string
          department: string
          fixed_bed_count: number
          hospital_unit_id: string
          id: string
          sector: string
          state_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          bed_prefix: string
          created_at?: string
          department: string
          fixed_bed_count?: number
          hospital_unit_id: string
          id?: string
          sector: string
          state_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          bed_prefix?: string
          created_at?: string
          department?: string
          fixed_bed_count?: number
          hospital_unit_id?: string
          id?: string
          sector?: string
          state_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sector_bed_capacities_hospital_unit_id_fkey"
            columns: ["hospital_unit_id"]
            isOneToOne: false
            referencedRelation: "hospital_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sector_bed_capacities_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      sepsis_protocols: {
        Row: {
          antibiotic_administration_date: string | null
          antibiotic_administration_time: string | null
          antibiotic_names: string | null
          antibiotic_prescription_date: string | null
          antibiotic_prescription_time: string | null
          attendance_number: string | null
          birth_date: string | null
          blood_culture_date: string | null
          blood_culture_time: string | null
          created_at: string
          created_by: string | null
          deletion_reason: string | null
          destination: string | null
          destination_date: string | null
          destination_hospital: string | null
          destination_time: string | null
          dysfunction_acidosis: boolean | null
          dysfunction_bilirubin: boolean | null
          dysfunction_consciousness: boolean | null
          dysfunction_excluded_date: string | null
          dysfunction_hypotension: boolean | null
          dysfunction_oliguria: boolean | null
          dysfunction_pao2: boolean | null
          dysfunction_platelets: boolean | null
          fluid_date: string | null
          fluid_solution: string | null
          fluid_time: string | null
          focus_abdominal: boolean | null
          focus_neurological: boolean | null
          focus_other: string | null
          focus_pulmonary: boolean | null
          focus_skin: boolean | null
          focus_urinary: boolean | null
          has_infection: boolean | null
          has_organic_dysfunction: boolean | null
          hospital: string | null
          hospital_unit_id: string
          id: string
          infection_excluded_date: string | null
          lactate_date: string | null
          lactate_result: string | null
          lactate_result_date: string | null
          lactate_result_time: string | null
          lactate_time: string | null
          medical_evaluation_date: string | null
          medical_evaluation_time: string | null
          notes: string | null
          opening_date: string | null
          opening_time: string | null
          outcome: string | null
          outcome_date: string | null
          outcome_time: string | null
          patient_id: string | null
          patient_name: string
          patient_weight: number | null
          responsible_name: string | null
          second_lactate_date: string | null
          second_lactate_result: string | null
          second_lactate_result_date: string | null
          second_lactate_result_time: string | null
          second_lactate_time: string | null
          sirs_heart_rate: boolean | null
          sirs_leukocytosis: boolean | null
          sirs_leukopenia: boolean | null
          sirs_respiratory_rate: boolean | null
          sirs_temp_high: boolean | null
          sirs_temp_low: boolean | null
          sirs_young_cells: boolean | null
          state_id: string
          updated_at: string
          volume_administered: number | null
        }
        ComputedFields: never
        Insert: {
          antibiotic_administration_date?: string | null
          antibiotic_administration_time?: string | null
          antibiotic_names?: string | null
          antibiotic_prescription_date?: string | null
          antibiotic_prescription_time?: string | null
          attendance_number?: string | null
          birth_date?: string | null
          blood_culture_date?: string | null
          blood_culture_time?: string | null
          created_at?: string
          created_by?: string | null
          deletion_reason?: string | null
          destination?: string | null
          destination_date?: string | null
          destination_hospital?: string | null
          destination_time?: string | null
          dysfunction_acidosis?: boolean | null
          dysfunction_bilirubin?: boolean | null
          dysfunction_consciousness?: boolean | null
          dysfunction_excluded_date?: string | null
          dysfunction_hypotension?: boolean | null
          dysfunction_oliguria?: boolean | null
          dysfunction_pao2?: boolean | null
          dysfunction_platelets?: boolean | null
          fluid_date?: string | null
          fluid_solution?: string | null
          fluid_time?: string | null
          focus_abdominal?: boolean | null
          focus_neurological?: boolean | null
          focus_other?: string | null
          focus_pulmonary?: boolean | null
          focus_skin?: boolean | null
          focus_urinary?: boolean | null
          has_infection?: boolean | null
          has_organic_dysfunction?: boolean | null
          hospital?: string | null
          hospital_unit_id: string
          id?: string
          infection_excluded_date?: string | null
          lactate_date?: string | null
          lactate_result?: string | null
          lactate_result_date?: string | null
          lactate_result_time?: string | null
          lactate_time?: string | null
          medical_evaluation_date?: string | null
          medical_evaluation_time?: string | null
          notes?: string | null
          opening_date?: string | null
          opening_time?: string | null
          outcome?: string | null
          outcome_date?: string | null
          outcome_time?: string | null
          patient_id?: string | null
          patient_name: string
          patient_weight?: number | null
          responsible_name?: string | null
          second_lactate_date?: string | null
          second_lactate_result?: string | null
          second_lactate_result_date?: string | null
          second_lactate_result_time?: string | null
          second_lactate_time?: string | null
          sirs_heart_rate?: boolean | null
          sirs_leukocytosis?: boolean | null
          sirs_leukopenia?: boolean | null
          sirs_respiratory_rate?: boolean | null
          sirs_temp_high?: boolean | null
          sirs_temp_low?: boolean | null
          sirs_young_cells?: boolean | null
          state_id: string
          updated_at?: string
          volume_administered?: number | null
        }
        Update: {
          antibiotic_administration_date?: string | null
          antibiotic_administration_time?: string | null
          antibiotic_names?: string | null
          antibiotic_prescription_date?: string | null
          antibiotic_prescription_time?: string | null
          attendance_number?: string | null
          birth_date?: string | null
          blood_culture_date?: string | null
          blood_culture_time?: string | null
          created_at?: string
          created_by?: string | null
          deletion_reason?: string | null
          destination?: string | null
          destination_date?: string | null
          destination_hospital?: string | null
          destination_time?: string | null
          dysfunction_acidosis?: boolean | null
          dysfunction_bilirubin?: boolean | null
          dysfunction_consciousness?: boolean | null
          dysfunction_excluded_date?: string | null
          dysfunction_hypotension?: boolean | null
          dysfunction_oliguria?: boolean | null
          dysfunction_pao2?: boolean | null
          dysfunction_platelets?: boolean | null
          fluid_date?: string | null
          fluid_solution?: string | null
          fluid_time?: string | null
          focus_abdominal?: boolean | null
          focus_neurological?: boolean | null
          focus_other?: string | null
          focus_pulmonary?: boolean | null
          focus_skin?: boolean | null
          focus_urinary?: boolean | null
          has_infection?: boolean | null
          has_organic_dysfunction?: boolean | null
          hospital?: string | null
          hospital_unit_id?: string
          id?: string
          infection_excluded_date?: string | null
          lactate_date?: string | null
          lactate_result?: string | null
          lactate_result_date?: string | null
          lactate_result_time?: string | null
          lactate_time?: string | null
          medical_evaluation_date?: string | null
          medical_evaluation_time?: string | null
          notes?: string | null
          opening_date?: string | null
          opening_time?: string | null
          outcome?: string | null
          outcome_date?: string | null
          outcome_time?: string | null
          patient_id?: string | null
          patient_name?: string
          patient_weight?: number | null
          responsible_name?: string | null
          second_lactate_date?: string | null
          second_lactate_result?: string | null
          second_lactate_result_date?: string | null
          second_lactate_result_time?: string | null
          second_lactate_time?: string | null
          sirs_heart_rate?: boolean | null
          sirs_leukocytosis?: boolean | null
          sirs_leukopenia?: boolean | null
          sirs_respiratory_rate?: boolean | null
          sirs_temp_high?: boolean | null
          sirs_temp_low?: boolean | null
          sirs_young_cells?: boolean | null
          state_id?: string
          updated_at?: string
          volume_administered?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sepsis_protocols_hospital_unit_id_fkey"
            columns: ["hospital_unit_id"]
            isOneToOne: false
            referencedRelation: "hospital_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sepsis_protocols_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sepsis_protocols_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      shift_handovers: {
        Row: {
          created_at: string
          created_by: string | null
          department: string
          handover_datetime: string
          handover_from: string | null
          handover_to: string | null
          hospital_unit_id: string
          id: string
          notes: string | null
          occupied_beds: number
          shift_type: string | null
          snapshot_data: NonNullable<Json>
          state_id: string
          total_patients: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          department?: string
          handover_datetime?: string
          handover_from?: string | null
          handover_to?: string | null
          hospital_unit_id: string
          id?: string
          notes?: string | null
          occupied_beds?: number
          shift_type?: string | null
          snapshot_data: NonNullable<Json>
          state_id: string
          total_patients?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          department?: string
          handover_datetime?: string
          handover_from?: string | null
          handover_to?: string | null
          hospital_unit_id?: string
          id?: string
          notes?: string | null
          occupied_beds?: number
          shift_type?: string | null
          snapshot_data?: NonNullable<Json>
          state_id?: string
          total_patients?: number
        }
        Relationships: [
          {
            foreignKeyName: "shift_handovers_hospital_unit_id_fkey"
            columns: ["hospital_unit_id"]
            isOneToOne: false
            referencedRelation: "hospital_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shift_handovers_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      states: {
        Row: {
          abbreviation: string
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          abbreviation: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          abbreviation?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      stroke_protocols: {
        Row: {
          arrival_date: string | null
          arrival_time: string | null
          attendance_number: string | null
          birth_date: string | null
          bp_diastolic: number | null
          bp_systolic: number | null
          cincinnati_arm_weakness: boolean | null
          cincinnati_facial_droop: boolean | null
          cincinnati_speech_abnormal: boolean | null
          conduct: string | null
          created_at: string
          created_by: string | null
          ct_aspects: number | null
          ct_date: string | null
          ct_findings: string | null
          ct_hemorrhage: boolean | null
          ct_time: string | null
          deletion_reason: string | null
          destination: string | null
          destination_date: string | null
          destination_time: string | null
          exclusion_active_bleeding: boolean | null
          exclusion_age: boolean | null
          exclusion_anticoagulation: boolean | null
          exclusion_bp_high: boolean | null
          exclusion_glucose: boolean | null
          exclusion_inr_high: boolean | null
          exclusion_other: string | null
          exclusion_platelets_low: boolean | null
          exclusion_previous_stroke: boolean | null
          exclusion_recent_surgery: boolean | null
          exclusion_window: boolean | null
          glucose: number | null
          hospital: string | null
          hospital_unit_id: string
          id: string
          inr: number | null
          last_seen_well_date: string | null
          last_seen_well_time: string | null
          nihss_10_dysarthria: number | null
          nihss_11_extinction: number | null
          nihss_1a_consciousness: number | null
          nihss_1b_questions: number | null
          nihss_1c_commands: number | null
          nihss_2_gaze: number | null
          nihss_3_visual_fields: number | null
          nihss_4_facial_palsy: number | null
          nihss_5a_left_arm: number | null
          nihss_5b_right_arm: number | null
          nihss_6a_left_leg: number | null
          nihss_6b_right_leg: number | null
          nihss_7_ataxia: number | null
          nihss_8_sensory: number | null
          nihss_9_language: number | null
          nihss_total: number | null
          notes: string | null
          opening_date: string | null
          opening_time: string | null
          outcome: string | null
          outcome_date: string | null
          outcome_time: string | null
          patient_id: string | null
          patient_name: string
          patient_weight: number | null
          platelets: number | null
          responsible_name: string | null
          state_id: string
          thrombolysis_date: string | null
          thrombolysis_dose: number | null
          thrombolysis_drug: string | null
          thrombolysis_eligible: boolean | null
          thrombolysis_time: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          arrival_date?: string | null
          arrival_time?: string | null
          attendance_number?: string | null
          birth_date?: string | null
          bp_diastolic?: number | null
          bp_systolic?: number | null
          cincinnati_arm_weakness?: boolean | null
          cincinnati_facial_droop?: boolean | null
          cincinnati_speech_abnormal?: boolean | null
          conduct?: string | null
          created_at?: string
          created_by?: string | null
          ct_aspects?: number | null
          ct_date?: string | null
          ct_findings?: string | null
          ct_hemorrhage?: boolean | null
          ct_time?: string | null
          deletion_reason?: string | null
          destination?: string | null
          destination_date?: string | null
          destination_time?: string | null
          exclusion_active_bleeding?: boolean | null
          exclusion_age?: boolean | null
          exclusion_anticoagulation?: boolean | null
          exclusion_bp_high?: boolean | null
          exclusion_glucose?: boolean | null
          exclusion_inr_high?: boolean | null
          exclusion_other?: string | null
          exclusion_platelets_low?: boolean | null
          exclusion_previous_stroke?: boolean | null
          exclusion_recent_surgery?: boolean | null
          exclusion_window?: boolean | null
          glucose?: number | null
          hospital?: string | null
          hospital_unit_id: string
          id?: string
          inr?: number | null
          last_seen_well_date?: string | null
          last_seen_well_time?: string | null
          nihss_10_dysarthria?: number | null
          nihss_11_extinction?: number | null
          nihss_1a_consciousness?: number | null
          nihss_1b_questions?: number | null
          nihss_1c_commands?: number | null
          nihss_2_gaze?: number | null
          nihss_3_visual_fields?: number | null
          nihss_4_facial_palsy?: number | null
          nihss_5a_left_arm?: number | null
          nihss_5b_right_arm?: number | null
          nihss_6a_left_leg?: number | null
          nihss_6b_right_leg?: number | null
          nihss_7_ataxia?: number | null
          nihss_8_sensory?: number | null
          nihss_9_language?: number | null
          nihss_total?: number | null
          notes?: string | null
          opening_date?: string | null
          opening_time?: string | null
          outcome?: string | null
          outcome_date?: string | null
          outcome_time?: string | null
          patient_id?: string | null
          patient_name: string
          patient_weight?: number | null
          platelets?: number | null
          responsible_name?: string | null
          state_id: string
          thrombolysis_date?: string | null
          thrombolysis_dose?: number | null
          thrombolysis_drug?: string | null
          thrombolysis_eligible?: boolean | null
          thrombolysis_time?: string | null
          updated_at?: string
        }
        Update: {
          arrival_date?: string | null
          arrival_time?: string | null
          attendance_number?: string | null
          birth_date?: string | null
          bp_diastolic?: number | null
          bp_systolic?: number | null
          cincinnati_arm_weakness?: boolean | null
          cincinnati_facial_droop?: boolean | null
          cincinnati_speech_abnormal?: boolean | null
          conduct?: string | null
          created_at?: string
          created_by?: string | null
          ct_aspects?: number | null
          ct_date?: string | null
          ct_findings?: string | null
          ct_hemorrhage?: boolean | null
          ct_time?: string | null
          deletion_reason?: string | null
          destination?: string | null
          destination_date?: string | null
          destination_time?: string | null
          exclusion_active_bleeding?: boolean | null
          exclusion_age?: boolean | null
          exclusion_anticoagulation?: boolean | null
          exclusion_bp_high?: boolean | null
          exclusion_glucose?: boolean | null
          exclusion_inr_high?: boolean | null
          exclusion_other?: string | null
          exclusion_platelets_low?: boolean | null
          exclusion_previous_stroke?: boolean | null
          exclusion_recent_surgery?: boolean | null
          exclusion_window?: boolean | null
          glucose?: number | null
          hospital?: string | null
          hospital_unit_id?: string
          id?: string
          inr?: number | null
          last_seen_well_date?: string | null
          last_seen_well_time?: string | null
          nihss_10_dysarthria?: number | null
          nihss_11_extinction?: number | null
          nihss_1a_consciousness?: number | null
          nihss_1b_questions?: number | null
          nihss_1c_commands?: number | null
          nihss_2_gaze?: number | null
          nihss_3_visual_fields?: number | null
          nihss_4_facial_palsy?: number | null
          nihss_5a_left_arm?: number | null
          nihss_5b_right_arm?: number | null
          nihss_6a_left_leg?: number | null
          nihss_6b_right_leg?: number | null
          nihss_7_ataxia?: number | null
          nihss_8_sensory?: number | null
          nihss_9_language?: number | null
          nihss_total?: number | null
          notes?: string | null
          opening_date?: string | null
          opening_time?: string | null
          outcome?: string | null
          outcome_date?: string | null
          outcome_time?: string | null
          patient_id?: string | null
          patient_name?: string
          patient_weight?: number | null
          platelets?: number | null
          responsible_name?: string | null
          state_id?: string
          thrombolysis_date?: string | null
          thrombolysis_dose?: number | null
          thrombolysis_drug?: string | null
          thrombolysis_eligible?: boolean | null
          thrombolysis_time?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      therapeutic_templates: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          hospital_unit_id: string | null
          id: string
          is_global: boolean
          items: NonNullable<Json>
          name: string
          protocol_type: string
          state_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          hospital_unit_id?: string | null
          id?: string
          is_global?: boolean
          items?: NonNullable<Json>
          name: string
          protocol_type: string
          state_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          hospital_unit_id?: string | null
          id?: string
          is_global?: boolean
          items?: NonNullable<Json>
          name?: string
          protocol_type?: string
          state_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "therapeutic_templates_hospital_unit_id_fkey"
            columns: ["hospital_unit_id"]
            isOneToOne: false
            referencedRelation: "hospital_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "therapeutic_templates_state_id_fkey"
            columns: ["state_id"]
            isOneToOne: false
            referencedRelation: "states"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_assignments: {
        Row: {
          acknowledged_at: string | null
          conductor_name: string | null
          conductor_user_id: string | null
          created_at: string
          finished_at: string | null
          id: string
          notes: string | null
          request_id: string
          started_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          conductor_name?: string | null
          conductor_user_id?: string | null
          created_at?: string
          finished_at?: string | null
          id?: string
          notes?: string | null
          request_id: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          acknowledged_at?: string | null
          conductor_name?: string | null
          conductor_user_id?: string | null
          created_at?: string
          finished_at?: string | null
          id?: string
          notes?: string | null
          request_id?: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "transport_assignments_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "bed_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_requests: {
        Row: {
          accepted_at: string | null
          assigned_to: string | null
          assigned_to_name: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          completed_at: string | null
          created_at: string
          department: string | null
          description: string | null
          destination: string
          hospital_unit_id: string
          id: string
          notes: string | null
          origin: string
          patient_bed: string | null
          patient_id: string | null
          patient_name: string | null
          priority: string
          request_type: string
          requested_by: string | null
          requested_by_name: string | null
          started_at: string | null
          state_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          assigned_to?: string | null
          assigned_to_name?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          created_at?: string
          department?: string | null
          description?: string | null
          destination: string
          hospital_unit_id: string
          id?: string
          notes?: string | null
          origin: string
          patient_bed?: string | null
          patient_id?: string | null
          patient_name?: string | null
          priority?: string
          request_type?: string
          requested_by?: string | null
          requested_by_name?: string | null
          started_at?: string | null
          state_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          assigned_to?: string | null
          assigned_to_name?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          completed_at?: string | null
          created_at?: string
          department?: string | null
          description?: string | null
          destination?: string
          hospital_unit_id?: string
          id?: string
          notes?: string | null
          origin?: string
          patient_bed?: string | null
          patient_id?: string | null
          patient_name?: string | null
          priority?: string
          request_type?: string
          requested_by?: string | null
          requested_by_name?: string | null
          started_at?: string | null
          state_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      unit_checklist_items: {
        Row: {
          completed: boolean
          completed_at: string | null
          completed_by: string | null
          completed_by_email: string | null
          created_at: string
          created_by: string | null
          created_by_email: string | null
          department: string
          hospital_unit_id: string
          id: string
          position: number
          state_id: string
          text: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          completed_at?: string | null
          completed_by?: string | null
          completed_by_email?: string | null
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          department: string
          hospital_unit_id: string
          id?: string
          position?: number
          state_id: string
          text: string
          updated_at?: string
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          completed_by?: string | null
          completed_by_email?: string | null
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          department?: string
          hospital_unit_id?: string
          id?: string
          position?: number
          state_id?: string
          text?: string
          updated_at?: string
        }
        Relationships: []
      }
      unit_shared_notes: {
        Row: {
          content: string
          created_at: string
          department: string
          hospital_unit_id: string
          id: string
          state_id: string
          updated_at: string
          updated_by: string | null
          updated_by_email: string | null
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          department: string
          hospital_unit_id: string
          id?: string
          state_id: string
          updated_at?: string
          updated_by?: string | null
          updated_by_email?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          department?: string
          hospital_unit_id?: string
          id?: string
          state_id?: string
          updated_at?: string
          updated_by?: string | null
          updated_by_email?: string | null
        }
        Relationships: []
      }
      user_consents: {
        Row: {
          accepted_at: string
          consent_type: string
          consent_version: string
          created_at: string
          id: string
          ip_address: unknown
          revoked_at: string | null
          revoked_reason: string | null
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          consent_type: string
          consent_version: string
          created_at?: string
          id?: string
          ip_address?: unknown
          revoked_at?: string | null
          revoked_reason?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          accepted_at?: string
          consent_type?: string
          consent_version?: string
          created_at?: string
          id?: string
          ip_address?: unknown
          revoked_at?: string | null
          revoked_reason?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_departments: {
        Row: {
          created_at: string
          department: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          department: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          department?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      user_hospital_assignments: {
        Row: {
          created_at: string
          hospital_unit_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hospital_unit_id: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          hospital_unit_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_hospital_assignments_hospital_unit_id_fkey"
            columns: ["hospital_unit_id"]
            isOneToOne: false
            referencedRelation: "hospital_units"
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
      uti_priorities: {
        Row: {
          added_by: string | null
          added_by_email: string | null
          created_at: string
          hospital_unit_id: string
          id: string
          notes: string | null
          patient_id: string
          position: number
          state_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          added_by_email?: string | null
          created_at?: string
          hospital_unit_id: string
          id?: string
          notes?: string | null
          patient_id: string
          position?: number
          state_id: string
          updated_at?: string
        }
        Update: {
          added_by?: string | null
          added_by_email?: string | null
          created_at?: string
          hospital_unit_id?: string
          id?: string
          notes?: string | null
          patient_id?: string
          position?: number
          state_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "uti_priorities_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_update_user_password: {
        Args: { p_email: string; p_new_password: string }
        Returns: Json
      }
      allocate_uti_transit_patient: {
        Args: { p_target_bed_id: string; p_transit_id: string }
        Returns: Json
      }
      cancel_uti_transit_patient: {
        Args: { p_reason?: string; p_transit_id: string }
        Returns: Json
      }
      get_auth_user_id_by_email: { Args: { p_email: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_approved_user: { Args: { _user_id: string }; Returns: boolean }
      is_clinical_staff: { Args: { _user_id: string }; Returns: boolean }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      search_movements_global: {
        Args: {
          p_hospital_unit_id: string
          p_limit?: number
          p_search_term: string
          p_state_id: string
        }
        Returns: {
          created_at: string
          destination: string
          id: string
          movement_type: string
          patient_bed: string
          patient_name: string
          patient_sector: string
        }[]
      }
      search_patients_global: {
        Args: {
          p_hospital_unit_id: string
          p_limit?: number
          p_search_term: string
          p_state_id: string
        }
        Returns: {
          bed_number: string
          department: string
          diagnoses: string
          id: string
          name: string
          sector: string
        }[]
      }
<<<<<<< PASSOMED
      setup_medicoporta_user: { Args: never; Returns: undefined }
      setup_medicouti_user: { Args: never; Returns: undefined }
      setup_visitante_user: { Args: never; Returns: undefined }
      user_can_access_hospital_unit: {
        Args: { _hospital_unit_id: string; _user_id: string }
        Returns: boolean
=======
      send_patient_to_uti_transit: {
        Args: {
          p_delete_source?: boolean
          p_notes?: string
          p_origin_label: string
          p_snapshot?: Json
          p_source_id: string
          p_target_unit: string
        }
        Returns: Json
      }
      setup_medicoporta_user: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      setup_medicouti_user: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      setup_visitante_user: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      transfer_patient_to_uti: {
        Args: {
          p_delete_source?: boolean
          p_destination_label: string
          p_notes?: string
          p_origin_label: string
          p_snapshot?: Json
          p_source_id: string
          p_target_id: string
        }
        Returns: Json
>>>>>>> HAPMAP
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "medico"
        | "porta"
        | "visitante"
        | "prescritor"
        | "uti"
        | "recepcao"
        | "enfermagem"
        | "fisioterapia"
        | "operacional"
        | "hotelaria"
        | "condutor"
      audit_action:
        | "INSERT"
        | "UPDATE"
        | "DELETE"
        | "SELECT"
        | "LOGIN"
        | "LOGOUT"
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
      app_role: [
        "admin",
        "medico",
        "porta",
        "visitante",
        "prescritor",
        "uti",
        "recepcao",
        "enfermagem",
        "fisioterapia",
        "operacional",
        "hotelaria",
        "condutor",
      ],
      audit_action: ["INSERT", "UPDATE", "DELETE", "SELECT", "LOGIN", "LOGOUT"],
    },
  },
} as const
