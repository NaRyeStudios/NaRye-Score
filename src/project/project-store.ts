export type SavedProject = {
  version: 1;
  name: string;
  bpm: number;
  notes: unknown[];
  clips: Array<{
    id: string;
    name: string;
    startBeat: number;
    lengthBeats: number;
    kind: "section" | "audio";
    audioKey?: string;
  }>;
  drumPattern: Record<string, boolean[]>;
  mixer: {
    channels: Array<{
      id: string;
      name: string;
      volume: number;
      pan: number;
      muted: boolean;
      solo: boolean;
      effects: {
        filterFrequency: number;
        delayMix: number;
        reverbMix: number;
      };
    }>;
    masterVolume: number;
  };
};

const PROJECT_KEY = "narye-score-project";
const DB_NAME = "narye-score-audio";
const STORE_NAME = "takes";

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveAudioTake(key: string, blob: Blob): Promise<void> {
  const db = await openAudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadAudioTake(key: string): Promise<string | null> {
  const db = await openAudioDb();
  const blob = await new Promise<Blob | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const request = tx.objectStore(STORE_NAME).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return blob ? URL.createObjectURL(blob) : null;
}

export function saveProject(project: SavedProject): void {
  localStorage.setItem(PROJECT_KEY, JSON.stringify(project));
}

export function loadProject(): SavedProject | null {
  const raw = localStorage.getItem(PROJECT_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SavedProject;
  } catch {
    return null;
  }
}

export function clearSavedProject(): void {
  localStorage.removeItem(PROJECT_KEY);
}
