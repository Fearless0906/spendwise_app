export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      categories: {
        Row: {
          color: Database["public"]["Enums"]["category_color"];
          created_at: string;
          emoji: string;
          id: string;
          is_income: boolean;
          name: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          color?: Database["public"]["Enums"]["category_color"];
          created_at?: string;
          emoji?: string;
          id?: string;
          is_income?: boolean;
          name: string;
          user_id?: string;
        };
        Update: {
          color?: Database["public"]["Enums"]["category_color"];
          created_at?: string;
          emoji?: string;
          id?: string;
          is_income?: boolean;
          name?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      export_templates: {
        Row: {
          created_at: string;
          enabled: boolean;
          icon: string;
          id: string;
          name: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          enabled?: boolean;
          icon?: string;
          id?: string;
          name: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          enabled?: boolean;
          icon?: string;
          id?: string;
          name?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          body: string;
          created_at: string;
          dedupe_key: string | null;
          id: string;
          kind: Database["public"]["Enums"]["notification_kind"];
          read_at: string | null;
          title: string;
          transaction_id: string | null;
          transfer_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body?: string;
          created_at?: string;
          dedupe_key?: string | null;
          id?: string;
          kind: Database["public"]["Enums"]["notification_kind"];
          read_at?: string | null;
          title: string;
          transaction_id?: string | null;
          transfer_id?: string | null;
          user_id: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          dedupe_key?: string | null;
          id?: string;
          kind?: Database["public"]["Enums"]["notification_kind"];
          read_at?: string | null;
          title?: string;
          transaction_id?: string | null;
          transfer_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_transaction_id_fkey";
            columns: ["transaction_id"];
            isOneToOne: false;
            referencedRelation: "transactions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_transfer_id_fkey";
            columns: ["transfer_id"];
            isOneToOne: false;
            referencedRelation: "transfers";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          balance_goal: number;
          biometric_lock: boolean;
          budget_alert: boolean;
          created_at: string;
          currency: string;
          default_wallet_id: string | null;
          export_format: string;
          full_name: string;
          id: string;
          monthly_budget: number;
          onboarded: boolean;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          balance_goal?: number;
          biometric_lock?: boolean;
          budget_alert?: boolean;
          created_at?: string;
          currency?: string;
          default_wallet_id?: string | null;
          export_format?: string;
          full_name?: string;
          id: string;
          monthly_budget?: number;
          onboarded?: boolean;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          balance_goal?: number;
          biometric_lock?: boolean;
          budget_alert?: boolean;
          created_at?: string;
          currency?: string;
          default_wallet_id?: string | null;
          export_format?: string;
          full_name?: string;
          id?: string;
          monthly_budget?: number;
          onboarded?: boolean;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_default_wallet_fk";
            columns: ["default_wallet_id", "id"];
            isOneToOne: false;
            referencedRelation: "wallet_balances";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "profiles_default_wallet_fk";
            columns: ["default_wallet_id", "id"];
            isOneToOne: false;
            referencedRelation: "wallets";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      transactions: {
        Row: {
          amount: number;
          category_id: string | null;
          created_at: string;
          id: string;
          kind: Database["public"]["Enums"]["transaction_kind"];
          merchant: string;
          note: string | null;
          occurred_at: string;
          payment_method: string | null;
          receipt_path: string | null;
          reference_id: string;
          status: Database["public"]["Enums"]["transaction_status"];
          user_id: string;
          wallet_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          category_id?: string | null;
          created_at?: string;
          id?: string;
          kind?: Database["public"]["Enums"]["transaction_kind"];
          merchant: string;
          note?: string | null;
          occurred_at?: string;
          payment_method?: string | null;
          receipt_path?: string | null;
          reference_id?: string;
          status?: Database["public"]["Enums"]["transaction_status"];
          user_id?: string;
          wallet_id: string;
        };
        Update: {
          amount?: number;
          category_id?: string | null;
          created_at?: string;
          id?: string;
          kind?: Database["public"]["Enums"]["transaction_kind"];
          merchant?: string;
          note?: string | null;
          occurred_at?: string;
          payment_method?: string | null;
          receipt_path?: string | null;
          reference_id?: string;
          status?: Database["public"]["Enums"]["transaction_status"];
          user_id?: string;
          wallet_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "transactions_category_id_user_id_fkey";
            columns: ["category_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "transactions_wallet_id_user_id_fkey";
            columns: ["wallet_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "wallet_balances";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "transactions_wallet_id_user_id_fkey";
            columns: ["wallet_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "wallets";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      transfers: {
        Row: {
          amount: number;
          created_at: string;
          from_wallet_id: string;
          id: string;
          note: string | null;
          occurred_at: string;
          to_wallet_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          from_wallet_id: string;
          id?: string;
          note?: string | null;
          occurred_at?: string;
          to_wallet_id: string;
          user_id?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          from_wallet_id?: string;
          id?: string;
          note?: string | null;
          occurred_at?: string;
          to_wallet_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "transfers_from_wallet_id_user_id_fkey";
            columns: ["from_wallet_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "wallet_balances";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "transfers_from_wallet_id_user_id_fkey";
            columns: ["from_wallet_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "wallets";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "transfers_to_wallet_id_user_id_fkey";
            columns: ["to_wallet_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "wallet_balances";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "transfers_to_wallet_id_user_id_fkey";
            columns: ["to_wallet_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "wallets";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      wallets: {
        Row: {
          created_at: string;
          description: string;
          emoji: string;
          id: string;
          kind: Database["public"]["Enums"]["wallet_kind"];
          name: string;
          opening_balance: number;
          status_label: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string;
          emoji?: string;
          id?: string;
          kind?: Database["public"]["Enums"]["wallet_kind"];
          name: string;
          opening_balance?: number;
          status_label?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          description?: string;
          emoji?: string;
          id?: string;
          kind?: Database["public"]["Enums"]["wallet_kind"];
          name?: string;
          opening_balance?: number;
          status_label?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      wallet_balances: {
        Row: {
          balance: number | null;
          created_at: string;
          description: string;
          emoji: string;
          id: string;
          kind: Database["public"]["Enums"]["wallet_kind"];
          name: string;
          opening_balance: number;
          status_label: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          balance?: never;
          created_at?: string | null;
          description?: string | null;
          emoji?: string | null;
          id?: string | null;
          kind?: Database["public"]["Enums"]["wallet_kind"] | null;
          name?: string | null;
          opening_balance?: number | null;
          status_label?: string | null;
          user_id?: string | null;
        };
        Update: {
          balance?: never;
          created_at?: string | null;
          description?: string | null;
          emoji?: string | null;
          id?: string | null;
          kind?: Database["public"]["Enums"]["wallet_kind"] | null;
          name?: string | null;
          opening_balance?: number | null;
          status_label?: string | null;
          user_id?: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      split_transaction: {
        Args: { p_parts?: number; p_transaction_id: string };
        Returns: {
          amount: number;
          category_id: string | null;
          created_at: string;
          id: string;
          kind: Database["public"]["Enums"]["transaction_kind"];
          merchant: string;
          note: string | null;
          occurred_at: string;
          payment_method: string | null;
          receipt_path: string | null;
          reference_id: string;
          status: Database["public"]["Enums"]["transaction_status"];
          user_id: string;
          wallet_id: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "transactions";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
    };
    Enums: {
      category_color: "primary" | "secondary" | "tertiary" | "neutral";
      notification_kind:
        "budget_warning" | "budget_exceeded" | "transfer" | "welcome";
      transaction_kind: "expense" | "income";
      transaction_status: "completed" | "pending" | "recurring";
      wallet_kind:
        "checking" | "savings" | "credit" | "investment" | "cash" | "other";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      category_color: ["primary", "secondary", "tertiary", "neutral"],
      notification_kind: [
        "budget_warning",
        "budget_exceeded",
        "transfer",
        "welcome",
      ],
      transaction_kind: ["expense", "income"],
      transaction_status: ["completed", "pending", "recurring"],
      wallet_kind: [
        "checking",
        "savings",
        "credit",
        "investment",
        "cash",
        "other",
      ],
    },
  },
} as const;
