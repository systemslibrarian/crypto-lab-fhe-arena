def predict(scenario) -> list[int]:
    info = scenario.info()
    growth = info["growth"]  # noise a and noise b give about growth * t * (a + b) after a multiplication

    answers = []
    for number, circuit in enumerate(info["circuits"], 1):
        q, t = circuit["q"], circuit["t"]
        doublings = circuit["doublings"]      # how often the ciphertext is added to itself before each multiplication
        relinearize = circuit["relinearize"]  # True if every product is turned back into two parts
        print("circuit", number, "- q", q, "- t", t, "- doublings", doublings, "- relinearize", relinearize)
        # TODO: after how many multiplications can the result still be decrypted?
        # For now this says that not even one multiplication works.
        answers.append(0)

    return answers  # one number for each circuit, in the same order
