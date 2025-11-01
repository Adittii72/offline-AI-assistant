import re
import threading
import pyttsx3
from plyer import notification


try:
    import winsound
    has_winsound = True
except ImportError:
    has_winsound = False

active_reminders = {}
reminder_counter = 0



def parse_time(text):
    """
    Convert natural language into (seconds, message, repeat).
    repeat=True means reminder should repeat forever.
    """
    text = text.lower()

  
    repeat = "every" in text


    match = re.search(r'(\d+)\s*(second|seconds|minute|minutes|hour|hours)', text)
    if not match:
        return None, text, repeat

    value = int(match.group(1))
    unit = match.group(2)

 
    if "second" in unit:
        seconds = value
    elif "minute" in unit:
        seconds = value * 60
    elif "hour" in unit:
        seconds = value * 3600
    else:
        seconds = value 

    message = re.sub(r'(in|after|every)\s*\d+\s*(seconds?|minutes?|hours?)', '', text, flags=re.IGNORECASE).strip()

    return seconds, message, repeat



def remind_after(seconds, message, repeat=False):
    global reminder_counter
    reminder_counter += 1
    reminder_id = reminder_counter

    def alert():
       
        if has_winsound:
            winsound.Beep(1000, 500)
        else:
            print("\a") 

       
        engine = pyttsx3.init()
        engine.say(message)
        engine.runAndWait()

      
        notification.notify(
            title="Reminder",
            message=message,
            timeout=5
        )

       
        if repeat and reminder_id in active_reminders:
            timer = threading.Timer(seconds, alert)
            active_reminders[reminder_id] = timer
            timer.start()

    timer = threading.Timer(seconds, alert)
    active_reminders[reminder_id] = timer
    timer.start()

    return reminder_id


def stop_reminder(reminder_id=None):
    if reminder_id == "all":
        for rid, timer in list(active_reminders.items()):
            timer.cancel()
            del active_reminders[rid]
        print("All reminders stopped.")
    elif reminder_id in active_reminders:
        active_reminders[reminder_id].cancel()
        del active_reminders[reminder_id]
        print(f"Reminder {reminder_id} stopped.")
    else:
        print("No such reminder found.")




if __name__ == "__main__":
    while True:
        user_input = input("\nEnter command: ").strip()

        if user_input.lower().startswith("remind me"):
            seconds, message, repeat = parse_time(user_input)
            if seconds:
                rid = remind_after(seconds, message, repeat)
                print(f"Reminder {rid} set! ({seconds}s, repeat={repeat})")
            else:
                print("Sorry, I couldn't understand the time.")

        elif user_input.lower().startswith("stop"):
            parts = user_input.split()
            if len(parts) == 2:
                if parts[1].lower() == "all":
                    stop_reminder("all")
                elif parts[1].isdigit():
                    stop_reminder(int(parts[1]))
                else:
                    print("Usage: stop <id> or stop all")
            else:
                print("Usage: stop <id> or stop all")

        elif user_input.lower() in ["exit", "quit"]:
            stop_reminder("all")
            print("Exiting...")
            break

        else:
            print("Commands: 'remind me ...', 'stop <id>', 'stop all', 'exit'")


