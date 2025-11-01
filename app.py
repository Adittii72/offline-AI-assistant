
from flask import Flask, request, jsonify
from flask_cors import CORS
import datetime
import threading


import reminder as reminder_module
from text_to_speech import speak
from test_gpt4all import get_gpt_response  


app = Flask(__name__, static_folder="static", static_url_path="/")
CORS(app)  





@app.route("/")
def index():
    return app.send_static_file("index.html")



@app.route("/api/gk", methods=["POST"])
def api_gk():
    data = request.get_json(force=True)
    q = data.get("question") or data.get("q")
    if not q:
        return jsonify({"error": "question required"}), 400

    try:
        answer = get_gpt_response(q) 
        return jsonify({"answer": answer})
    except Exception as e:
        return jsonify({"error": str(e)}), 500



@app.route("/api/set_reminder", methods=["POST"])
def api_set_reminder():
    data = request.get_json(force=True)
    typ = data.get("type")
    message = data.get("message", "Reminder")

    if typ == "timer":
        duration_ms = int(data.get("duration_ms", 0))
        if duration_ms <= 0:
            return jsonify({"error": "duration_ms must be > 0"}), 400

        seconds = max(1, duration_ms // 1000)
        rid = reminder_module.remind_after(seconds, message, repeat=False)
        eta = (datetime.datetime.now() + datetime.timedelta(seconds=seconds)).isoformat()
        return jsonify({"id": rid, "eta": eta})

    elif typ == "alarm":
        time_str = data.get("time")
        if not time_str:
            return jsonify({"error": "time required for alarm"}), 400

        hh, mm = map(int, time_str.split(":"))
        now = datetime.datetime.now()
        alarm_dt = now.replace(hour=hh, minute=mm, second=0, microsecond=0)

       
        if alarm_dt <= now:
            alarm_dt += datetime.timedelta(days=1)

        seconds = int((alarm_dt - now).total_seconds())
        rid = reminder_module.remind_after(seconds, message, repeat=False)
        return jsonify({"id": rid, "eta": alarm_dt.isoformat()})

    else:
        return jsonify({"error": "unknown type"}), 400



@app.route("/api/cancel_reminder", methods=["POST"])
def api_cancel_reminder():
    data = request.get_json(force=True)
    rid = data.get("id")
    if rid is None:
        return jsonify({"error": "id required"}), 400

    try:
        reminder_module.stop_reminder(rid)
        return jsonify({"ok": True})
    except Exception as e:
        return jsonify({"error": str(e)}), 500



@app.route("/api/cancel_all", methods=["POST"])
def api_cancel_all():
    reminder_module.stop_reminder("all")
    return jsonify({"ok": True})



@app.route("/api/speech_to_text", methods=["POST"])
def api_speech_to_text():
    data = request.get_json(force=True)
  
    print("🎤 STT payload received:", data)
    return jsonify({"ok": True})



@app.route("/api/text_to_speech", methods=["POST"])
def api_text_to_speech():
    data = request.get_json(force=True)
    text = data.get("text", "")
    if not text:
        return jsonify({"error": "text required"}), 400

   
    threading.Thread(target=speak, args=(text,), daemon=True).start()
    return jsonify({"spoken": True})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True, threaded=True)
