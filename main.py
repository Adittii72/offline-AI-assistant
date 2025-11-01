from speech_to_text import recognize_speech
from text_to_speech import speak
from test_gpt4all import get_gpt_response  

def text_input_flow():
    text = input("Type your question: ")
    answer = get_gpt_response(text)             
    print("Assistant (text output):", answer)   
    
    toggle = input("Press 's' to hear it in speech, any other key to skip: ")
    if toggle.lower() == 's':
        print("🎤 Speaking...")
        speak_long_text(answer)                  
        input("Speech finished. Press Enter to continue...")


def speech_input_flow():
    print("🎤 Speak now...")
    spoken_text = recognize_speech()            
    print("You said:", spoken_text)

    answer = get_gpt_response(spoken_text)       
    print("Assistant (speech output):")
    speak_long_text(answer)                      

    toggle = input("Press 't' to also see text, any other key to skip: ")
    if toggle.lower() == 't':
        print("Assistant (text output):", answer)
    input("✅ Speech finished. Press Enter to continue...")


def speak_long_text(text):
    import pyttsx3
    engine = pyttsx3.init()
    chunks = text.split('. ')  
    for chunk in chunks:
        engine.say(chunk)
    engine.runAndWait()


def main():
    while True:
        print("\nChoose input method:")
        print("1. Text Input")
        print("2. Speech Input")
        print("3. Exit")
        choice = input("Enter 1, 2 or 3: ")

        if choice == '1':
            text_input_flow()
        elif choice == '2':
            speech_input_flow()
        elif choice == '3':
            print("👋 Goodbye!")
            break
        else:
            print("Invalid choice. Try again.")

if __name__ == "__main__":
    main()
