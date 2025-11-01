
import pyttsx3


engine = pyttsx3.init()

def speak(text):
    """
    Converts text to speech.
    Usage: call speak("Hello world")
    """
    engine.say(text)
    engine.runAndWait()


if __name__ == "__main__":
    test_text = "I've got so many things to tell you"
    speak(test_text)
