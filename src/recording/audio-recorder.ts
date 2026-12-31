export type RecordingState = "idle" | "recording" | "recorded";

export type RecordingTake = {
  url: string;
  blob: Blob;
};

export class AudioRecorder {
  private recorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private chunks: Blob[] = [];
  private url: string | null = null;

  async start(): Promise<void> {
    if (this.recorder?.state === "recording") return;
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.chunks = [];

    const preferredTypes = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"];
    const mimeType = preferredTypes.find((type) => MediaRecorder.isTypeSupported(type));
    this.recorder = mimeType ? new MediaRecorder(this.stream, { mimeType }) : new MediaRecorder(this.stream);

    this.recorder.ondataavailable = (event) => {
      if (event.data.size > 0) this.chunks.push(event.data);
    };
    this.recorder.start();
  }

  async stop(): Promise<RecordingTake> {
    if (!this.recorder || this.recorder.state !== "recording") {
      throw new Error("Recording is not active.");
    }

    return new Promise((resolve, reject) => {
      const recorder = this.recorder!;
      recorder.onstop = () => {
        try {
          const blob = new Blob(this.chunks, { type: recorder.mimeType || "audio/webm" });
          if (this.url) URL.revokeObjectURL(this.url);
          this.url = URL.createObjectURL(blob);
          this.stream?.getTracks().forEach((track) => track.stop());
          this.stream = null;
          resolve({ url: this.url, blob });
        } catch (error) {
          reject(error);
        }
      };
      recorder.onerror = () => reject(new Error("The browser could not finish the recording."));
      recorder.stop();
    });
  }

  dispose(): void {
    if (this.recorder?.state === "recording") this.recorder.stop();
    this.stream?.getTracks().forEach((track) => track.stop());
    if (this.url) URL.revokeObjectURL(this.url);
    this.recorder = null;
    this.stream = null;
    this.url = null;
    this.chunks = [];
  }
}
