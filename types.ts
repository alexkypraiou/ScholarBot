
export interface Source {
  title: string;
  uri: string;
}

export interface GroundingChunk {
  web?: {
    uri: string;
    title: string;
  };
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  sources?: Source[];
  images?: string[];
  timestamp: number;
}

export enum AppMode {
  RESEARCH = 'RESEARCH',
  LIVE_TUTOR = 'LIVE_TUTOR'
}

export enum TutorContext {
  ACADEMIC = 'ACADEMIC',
  ELECTRONICS = 'ELECTRONICS'
}

export enum AIProvider {
  GEMINI = 'GEMINI',
  OLLAMA = 'OLLAMA'
}

export interface TranscriptionEntry {
  text: string;
  type: 'input' | 'output';
}

export interface WhiteboardPage {
  id: string;
  type: 'manual' | 'diagram' | 'datasheet' | 'web';
  title: string;
  content: string;
  uri?: string;
  image?: string;
}
