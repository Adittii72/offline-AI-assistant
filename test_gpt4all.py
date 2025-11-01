from gpt4all import GPT4All


models = {
    "llama": r"D:\Projects\AI Assistant\Models\Meta-Llama-3.1-8B-Instruct-128k-Q4_0",
    "nous": r"D:\Projects\AI Assistant\Models\Nous-Hermes-2-Mistral-7B-DPO.Q4_0"
}


chosen_model = "llama"  # or "nous"


print(f"\nLoading {chosen_model} model... please wait")
gpt = GPT4All(models[chosen_model], allow_download=False)
print("\n GPT4All is ready!\n")

def get_gpt_response(prompt, max_tokens=200):
    """
    Returns GPT4All response for the given prompt.
    """
    response = gpt.generate(prompt, max_tokens=max_tokens)
    return response.strip()

