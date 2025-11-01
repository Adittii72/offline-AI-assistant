import sounddevice as sd
import queue
import json
from vosk import Model, KaldiRecognizer


model = Model(r"D:\Projects\AI Assistant\Models\vosk-model-small-en-us-0.15\vosk-model-small-en-us-0.15") 


recognizer = KaldiRecognizer(model, 16000)


q = queue.Queue()

def callback(indata, frames, time, status):
    if status:
        print(status)
    q.put(bytes(indata))


def recognize_speech():
    """
    Listens to microphone and returns recognized speech as text
    """
    with sd.RawInputStream(samplerate=16000, blocksize=8000, dtype='int16',
                           channels=1, callback=callback):
        print("🎤 Speak something...")
        recognized_text = ""
        while True:
            data = q.get()
            if recognizer.AcceptWaveform(data):
                result = json.loads(recognizer.Result())
                recognized_text = result.get("text", "")
                break
        return recognized_text
