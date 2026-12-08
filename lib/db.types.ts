// This file was auto-generated. Do not edit.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      appointments: {
        Row: {
          bank_id: number
          created_at: string
          donor_id: string
          id: number
          slot_at: string
          status: Database["public"]["Enums"]["appointment_status"]
        }
        Insert: {
          bank_id: number
          created_at?: string
          donor_id?: string
          id?: never
          slot_at: string
          status?: Database["public"]["Enums"]["appointment_status"]
        }
        Update: {
          bank_id?: number
          created_at?: string
          donor_id?: string
          id?: never
          slot_at?: string
          status?: Database["public"]["Enums"]["appointment_status"]
        }
        Relationships: [
          {
            foreignKeyName: "appointments_bank_id_fkey"
            columns: ["bank_id"]
            isOneToOne: false
            referencedRelation: "blood_banks"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_staff: {
        Row: {
          bank_id: number
          created_at: string
          user_id: string
        }
        Insert: {
          bank_id: number
          created_at?: string
          user_id: string
        }
        Update: {
          bank_id?: number
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_staff_bank_id_fkey"
            columns: ["bank_id"]
            isOneToOne: false
            referencedRelation: "blood_banks"
            referencedColumns: ["id"]
          },
        ]
      }
      blood_banks: {
        Row: {
          address: string
          appointment_channel: string | null
          city: string
          created_at: string
          hours: string | null
          id: number
          is_demo: boolean
          lat: number
          lng: number
          name: string
          phone: string | null
          province: string
          source_url: string | null
        }
        Insert: {
          address: string
          appointment_channel?: string | null
          city: string
          created_at?: string
          hours?: string | null
          id?: never
          is_demo?: boolean
          lat: number
          lng: number
          name: string
          phone?: string | null
          province: string
          source_url?: string | null
        }
        Update: {
          address?: string
          appointment_channel?: string | null
          city?: string
          created_at?: string
          hours?: string | null
          id?: never
          is_demo?: boolean
          lat?: number
          lng?: number
          name?: string
          phone?: string | null
          province?: string
          source_url?: string | null
        }
        Relationships: []
      }
      blood_drives: {
        Row: {
          address: string
          city: string
          created_at: string
          ends_at: string | null
          id: number
          lat: number
          lng: number
          organizer: string
          place_name: string
          province: string
          source_url: string
          starts_at: string
        }
        Insert: {
          address: string
          city: string
          created_at?: string
          ends_at?: string | null
          id?: never
          lat: number
          lng: number
          organizer: string
          place_name: string
          province: string
          source_url: string
          starts_at: string
        }
        Update: {
          address?: string
          city?: string
          created_at?: string
          ends_at?: string | null
          id?: never
          lat?: number
          lng?: number
          organizer?: string
          place_name?: string
          province?: string
          source_url?: string
          starts_at?: string
        }
        Relationships: []
      }
      blood_stock: {
        Row: {
          bank_id: number
          blood_group: Database["public"]["Enums"]["blood_group"]
          id: number
          level: Database["public"]["Enums"]["stock_level"]
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          bank_id: number
          blood_group: Database["public"]["Enums"]["blood_group"]
          id?: never
          level?: Database["public"]["Enums"]["stock_level"]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          bank_id?: number
          blood_group?: Database["public"]["Enums"]["blood_group"]
          id?: never
          level?: Database["public"]["Enums"]["stock_level"]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blood_stock_bank_id_fkey"
            columns: ["bank_id"]
            isOneToOne: false
            referencedRelation: "blood_banks"
            referencedColumns: ["id"]
          },
        ]
      }
      donations: {
        Row: {
          bank_id: number | null
          created_at: string
          donated_on: string
          donor_id: string
          id: number
          recorded_by: string | null
          self_reported: boolean
          used_at: string | null
        }
        Insert: {
          bank_id?: number | null
          created_at?: string
          donated_on: string
          donor_id: string
          id?: never
          recorded_by?: string | null
          self_reported?: boolean
          used_at?: string | null
        }
        Update: {
          bank_id?: number | null
          created_at?: string
          donated_on?: string
          donor_id?: string
          id?: never
          recorded_by?: string | null
          self_reported?: boolean
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "donations_bank_id_fkey"
            columns: ["bank_id"]
            isOneToOne: false
            referencedRelation: "blood_banks"
            referencedColumns: ["id"]
          },
        ]
      }
      donors: {
        Row: {
          blood_group: Database["public"]["Enums"]["blood_group"] | null
          city: string
          consent_at: string
          created_at: string
          display_name: string
          notify_by_email: boolean
          province: string
          sex: string | null
          user_id: string
        }
        Insert: {
          blood_group?: Database["public"]["Enums"]["blood_group"] | null
          city: string
          consent_at?: string
          created_at?: string
          display_name: string
          notify_by_email?: boolean
          province: string
          sex?: string | null
          user_id?: string
        }
        Update: {
          blood_group?: Database["public"]["Enums"]["blood_group"] | null
          city?: string
          consent_at?: string
          created_at?: string
          display_name?: string
          notify_by_email?: boolean
          province?: string
          sex?: string | null
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      my_next_donation: {
        Args: never
        Returns: {
          donations_last_year: number
          last_donated_on: string
          next_possible_on: string
          yearly_max: number
        }[]
      }
    }
    Enums: {
      appointment_status: "reservado" | "cancelado" | "asistio" | "no_asistio"
      blood_group: "0-" | "0+" | "A-" | "A+" | "B-" | "B+" | "AB-" | "AB+"
      stock_level: "normal" | "bajo" | "critico"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalAmplify">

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
      appointment_status: ["reservado", "cancelado", "asistio", "no_asistio"],
      blood_group: ["0-", "0+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
      stock_level: ["normal", "bajo", "critico"],
    },
  },
} as const
