def predict(scenario) -> list[int]:
    info = scenario.info()
    answers = []
    for circuit in info["circuits"]:
        q, t = circuit["q"], circuit["t"]
        limit = q // t / 2  # decryption rounds to the nearest multiple of delta = q // t
        noise, count = 1, 0  # a new ciphertext has a noise of 1
        while True:
            noise *= 2 ** circuit["doublings"]           # each addition to itself doubles the noise
            noise = info["growth"] * t * (noise + 1)     # the other factor is new, so its noise is 1
            if noise > limit:
                break
            count += 1
        if not circuit["relinearize"]:
            count = min(count, 1)  # a product has three parts, and the next multiplication reads only two
        answers.append(count)
    return answers
