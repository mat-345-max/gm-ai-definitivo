export interface GroqMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface GroqStatus {
  enabled: boolean;
  provider: "groq";
  model: string;
  metrics: {
    calls: number;
    failures: number;
    lastCallAt: string;
    avgLatencyMs: number;
    lastLatencyMs: number;
  };
  note: string;
}

