export type SavedProject = {
  version: 1;
  name: string;
  bpm: number;
  tracks?: Array<{ id: string; name: string; type: "instrument" | "drums" | "audio"; mixerChannelId: string }>;
  notes: unknown[];
  clips: Array<{
    id: string;
    name: string;
    startBeat: number;
    lengthBeats: number;
    kind: "section" | "audio";
    audioKey?: string;
    trackId?: string;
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


export type ExportedProject = SavedProject & {
  audio: Array<{ key: string; mimeType: string; dataUrl: string }>;
};

export async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(dataUrl: string, mimeType: string): Promise<Blob> {
  const response = await fetch(dataUrl);
  const buffer = await response.arrayBuffer();
  return new Blob([buffer], { type: mimeType });
}

export async function exportProjectBundle(project: SavedProject, audioClips: Array<{ key: string; url: string }>): Promise<ExportedProject> {
  const audio = [];
  for (const clip of audioClips) {
    const response = await fetch(clip.url);
    const blob = await response.blob();
    audio.push({
      key: clip.key,
      mimeType: blob.type || "audio/webm",
      dataUrl: await blobToDataUrl(blob),
    });
  }
  return { ...project, audio };
}

export async function importProjectBundle(bundle: ExportedProject): Promise<void> {
  for (const item of bundle.audio ?? []) {
    const blob = await dataUrlToBlob(item.dataUrl, item.mimeType);
    await saveAudioTake(item.key, blob);
  }
  saveProject({
    version: 1,
    name: bundle.name,
    bpm: bundle.bpm,
    notes: bundle.notes,
    clips: bundle.clips,
    drumPattern: bundle.drumPattern,
    mixer: bundle.mixer,
  });
}
