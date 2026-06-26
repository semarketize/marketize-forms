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
      companies: {
        Row: {
          city: string | null
          country: string | null
          created_at: string
          custom_fields: Json | null
          domain: string | null
          id: string
          industry: string | null
          name: string
          notes: string | null
          owner_id: string
          phone: string | null
          size: string | null
          state: string | null
          tags: string[] | null
          updated_at: string
          website: string | null
        }
        Insert: {
          city?: string | null
          country?: string | null
          created_at?: string
          custom_fields?: Json | null
          domain?: string | null
          id?: string
          industry?: string | null
          name: string
          notes?: string | null
          owner_id: string
          phone?: string | null
          size?: string | null
          state?: string | null
          tags?: string[] | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          city?: string | null
          country?: string | null
          created_at?: string
          custom_fields?: Json | null
          domain?: string | null
          id?: string
          industry?: string | null
          name?: string
          notes?: string | null
          owner_id?: string
          phone?: string | null
          size?: string | null
          state?: string | null
          tags?: string[] | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      contacts: {
        Row: {
          company_id: string | null
          created_at: string
          custom_fields: Json | null
          email: string | null
          first_name: string | null
          first_touch: Json | null
          full_name: string | null
          id: string
          job_title: string | null
          last_activity_at: string | null
          last_name: string | null
          last_touch: Json | null
          lifecycle_stage: string | null
          owner_id: string
          owner_user_id: string | null
          phone: string | null
          source: string | null
          tags: string[] | null
          updated_at: string
          utm: Json | null
          whatsapp: string | null
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          custom_fields?: Json | null
          email?: string | null
          first_name?: string | null
          first_touch?: Json | null
          full_name?: string | null
          id?: string
          job_title?: string | null
          last_activity_at?: string | null
          last_name?: string | null
          last_touch?: Json | null
          lifecycle_stage?: string | null
          owner_id: string
          owner_user_id?: string | null
          phone?: string | null
          source?: string | null
          tags?: string[] | null
          updated_at?: string
          utm?: Json | null
          whatsapp?: string | null
        }
        Update: {
          company_id?: string | null
          created_at?: string
          custom_fields?: Json | null
          email?: string | null
          first_name?: string | null
          first_touch?: Json | null
          full_name?: string | null
          id?: string
          job_title?: string | null
          last_activity_at?: string | null
          last_name?: string | null
          last_touch?: Json | null
          lifecycle_stage?: string | null
          owner_id?: string
          owner_user_id?: string | null
          phone?: string | null
          source?: string | null
          tags?: string[] | null
          updated_at?: string
          utm?: Json | null
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contacts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      external_api_keys: {
        Row: {
          created_at: string
          id: string
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          revoked_at: string | null
          scopes: string[]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name?: string
          revoked_at?: string | null
          scopes?: string[]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          revoked_at?: string | null
          scopes?: string[]
          user_id?: string
        }
        Relationships: []
      }
      form_fields: {
        Row: {
          created_at: string
          description: string | null
          form_id: string
          id: string
          label: string
          logic: Json
          options: Json
          placeholder: string | null
          position: number
          required: boolean
          score_weights: Json
          type: Database["public"]["Enums"]["field_type"]
          validation: Json
        }
        Insert: {
          created_at?: string
          description?: string | null
          form_id: string
          id?: string
          label?: string
          logic?: Json
          options?: Json
          placeholder?: string | null
          position?: number
          required?: boolean
          score_weights?: Json
          type: Database["public"]["Enums"]["field_type"]
          validation?: Json
        }
        Update: {
          created_at?: string
          description?: string | null
          form_id?: string
          id?: string
          label?: string
          logic?: Json
          options?: Json
          placeholder?: string | null
          position?: number
          required?: boolean
          score_weights?: Json
          type?: Database["public"]["Enums"]["field_type"]
          validation?: Json
        }
        Relationships: [
          {
            foreignKeyName: "form_fields_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "forms"
            referencedColumns: ["id"]
          },
        ]
      }
      form_submissions: {
        Row: {
          completed_at: string
          form_id: string
          id: string
          metadata: Json
          score: number
          started_at: string | null
        }
        Insert: {
          completed_at?: string
          form_id: string
          id?: string
          metadata?: Json
          score?: number
          started_at?: string | null
        }
        Update: {
          completed_at?: string
          form_id?: string
          id?: string
          metadata?: Json
          score?: number
          started_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "form_submissions_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "forms"
            referencedColumns: ["id"]
          },
        ]
      }
      form_views: {
        Row: {
          completed: boolean
          completed_at: string | null
          form_id: string
          id: string
          last_field_idx: number
          referrer: string | null
          session_id: string
          started_at: string
          submission_id: string | null
          updated_at: string
          user_agent: string | null
          utm: Json
        }
        Insert: {
          completed?: boolean
          completed_at?: string | null
          form_id: string
          id?: string
          last_field_idx?: number
          referrer?: string | null
          session_id: string
          started_at?: string
          submission_id?: string | null
          updated_at?: string
          user_agent?: string | null
          utm?: Json
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          form_id?: string
          id?: string
          last_field_idx?: number
          referrer?: string | null
          session_id?: string
          started_at?: string
          submission_id?: string | null
          updated_at?: string
          user_agent?: string | null
          utm?: Json
        }
        Relationships: []
      }
      forms: {
        Row: {
          created_at: string
          description: string | null
          id: string
          owner_id: string
          settings: Json
          slug: string
          status: Database["public"]["Enums"]["form_status"]
          submissions_count: number
          theme: Json
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          owner_id: string
          settings?: Json
          slug: string
          status?: Database["public"]["Enums"]["form_status"]
          submissions_count?: number
          theme?: Json
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          owner_id?: string
          settings?: Json
          slug?: string
          status?: Database["public"]["Enums"]["form_status"]
          submissions_count?: number
          theme?: Json
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      lead_activities: {
        Row: {
          content: string | null
          created_at: string
          id: string
          lead_id: string
          type: string
        }
        Insert: {
          content?: string | null
          created_at?: string
          id?: string
          lead_id: string
          type: string
        }
        Update: {
          content?: string | null
          created_at?: string
          id?: string
          lead_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          company_id: string | null
          contact_id: string | null
          created_at: string
          email: string | null
          form_id: string | null
          id: string
          name: string | null
          notes: string | null
          owner_id: string
          phone: string | null
          score: number
          source: string | null
          stage: Database["public"]["Enums"]["lead_stage"]
          submission_id: string | null
          tags: string[]
          updated_at: string
          utm: Json | null
        }
        Insert: {
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          email?: string | null
          form_id?: string | null
          id?: string
          name?: string | null
          notes?: string | null
          owner_id: string
          phone?: string | null
          score?: number
          source?: string | null
          stage?: Database["public"]["Enums"]["lead_stage"]
          submission_id?: string | null
          tags?: string[]
          updated_at?: string
          utm?: Json | null
        }
        Update: {
          company_id?: string | null
          contact_id?: string | null
          created_at?: string
          email?: string | null
          form_id?: string | null
          id?: string
          name?: string | null
          notes?: string | null
          owner_id?: string
          phone?: string | null
          score?: number
          source?: string | null
          stage?: Database["public"]["Enums"]["lead_stage"]
          submission_id?: string | null
          tags?: string[]
          updated_at?: string
          utm?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "forms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "form_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          company: string | null
          created_at: string
          full_name: string | null
          id: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          company?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          company?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          count: number
          key: string
          updated_at: string
          window_start: string
        }
        Insert: {
          count?: number
          key: string
          updated_at?: string
          window_start?: string
        }
        Update: {
          count?: number
          key?: string
          updated_at?: string
          window_start?: string
        }
        Relationships: []
      }
      submission_answers: {
        Row: {
          created_at: string
          field_id: string
          id: string
          submission_id: string
          value: Json
        }
        Insert: {
          created_at?: string
          field_id: string
          id?: string
          submission_id: string
          value?: Json
        }
        Update: {
          created_at?: string
          field_id?: string
          id?: string
          submission_id?: string
          value?: Json
        }
        Relationships: [
          {
            foreignKeyName: "submission_answers_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "form_fields"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_answers_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "form_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      webhook_deliveries: {
        Row: {
          attempted_at: string
          id: string
          payload: Json | null
          response: string | null
          status: number | null
          webhook_id: string
        }
        Insert: {
          attempted_at?: string
          id?: string
          payload?: Json | null
          response?: string | null
          status?: number | null
          webhook_id: string
        }
        Update: {
          attempted_at?: string
          id?: string
          payload?: Json | null
          response?: string | null
          status?: number | null
          webhook_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_deliveries_webhook_id_fkey"
            columns: ["webhook_id"]
            isOneToOne: false
            referencedRelation: "webhooks"
            referencedColumns: ["id"]
          },
        ]
      }
      webhooks: {
        Row: {
          active: boolean
          created_at: string
          events: string[]
          form_id: string
          id: string
          secret: string
          url: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          events?: string[]
          form_id: string
          id?: string
          secret?: string
          url: string
        }
        Update: {
          active?: boolean
          created_at?: string
          events?: string[]
          form_id?: string
          id?: string
          secret?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhooks_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "forms"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_rate_limit: {
        Args: { _key: string; _max: number; _window_seconds: number }
        Returns: boolean
      }
      get_public_form: {
        Args: { _slug: string }
        Returns: {
          description: string
          id: string
          settings: Json
          slug: string
          status: Database["public"]["Enums"]["form_status"]
          submissions_count: number
          theme: Json
          title: string
        }[]
      }
      get_public_form_fields: {
        Args: { _form_id: string }
        Returns: {
          created_at: string
          description: string
          form_id: string
          id: string
          label: string
          logic: Json
          options: Json
          placeholder: string
          position: number
          required: boolean
          type: Database["public"]["Enums"]["field_type"]
          validation: Json
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_safe_external_url: { Args: { _url: string }; Returns: boolean }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
      submit_public_form:
        | {
            Args: {
              _answers: Json
              _client_ip?: string
              _email?: string
              _form_id: string
              _name?: string
              _phone?: string
              _user_agent?: string
            }
            Returns: string
          }
        | {
            Args: {
              _answers: Json
              _client_ip?: string
              _email?: string
              _form_id: string
              _name?: string
              _phone?: string
              _session_id?: string
              _started_at?: string
              _user_agent?: string
              _utm?: Json
            }
            Returns: string
          }
      track_form_progress: {
        Args: { _field_idx: number; _session_id: string; _slug: string }
        Returns: undefined
      }
      track_form_view: {
        Args: {
          _client_ip?: string
          _referrer?: string
          _session_id: string
          _slug: string
          _user_agent?: string
          _utm?: Json
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "member" | "super_admin"
      field_type:
        | "welcome"
        | "thank_you"
        | "section"
        | "short_text"
        | "long_text"
        | "email"
        | "phone"
        | "number"
        | "multiple_choice"
        | "checkboxes"
        | "dropdown"
        | "yes_no"
        | "date"
        | "file_upload"
        | "rating"
        | "nps"
        | "scale"
        | "currency"
        | "cpf"
        | "cnpj"
        | "cep"
        | "birth_date"
        | "age_range"
        | "state_br"
        | "region_br"
        | "revenue_range"
        | "seniority"
        | "company_size"
        | "image_block"
        | "video_block"
        | "transition"
      form_status: "draft" | "published" | "archived"
      lead_stage:
        | "new"
        | "contacted"
        | "qualified"
        | "proposal"
        | "won"
        | "lost"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["admin", "member", "super_admin"],
      field_type: [
        "welcome",
        "thank_you",
        "section",
        "short_text",
        "long_text",
        "email",
        "phone",
        "number",
        "multiple_choice",
        "checkboxes",
        "dropdown",
        "yes_no",
        "date",
        "file_upload",
        "rating",
        "nps",
        "scale",
        "currency",
        "cpf",
        "cnpj",
        "cep",
        "birth_date",
        "age_range",
        "state_br",
        "region_br",
        "revenue_range",
        "seniority",
        "company_size",
        "image_block",
        "video_block",
        "transition",
      ],
      form_status: ["draft", "published", "archived"],
      lead_stage: ["new", "contacted", "qualified", "proposal", "won", "lost"],
    },
  },
} as const
