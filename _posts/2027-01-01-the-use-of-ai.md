---
title: The Use of AI
topic: technology
summary: What does a 14B model actually do, and will it run on your laptop? Follow one support ticket from words to weights, then try the GPU calculator and quiz.
cover: /blog/photos/ai-language.jpg
cover_alt: Letter tiles breaking into glowing green cubes as they flow from a speech bubble into a processor.
published: true
lesson: ai
---

The first thing I usually want to know about a graphics card is how well it’ll run a game. Then I wanted to run a language model on my own computer, and the question changed. How could an older card with 24 GB of memory run something a newer 16 GB card might struggle to load?

To answer that, let’s start with a message anyone who has worked on a service desk will recognise.

> “Wi-Fi is down again. We have a client call in ten minutes.”

What should you ask first? I’d want to know whether one laptop is offline or the entire floor has gone quiet. That distinction matters more than how urgently the message was written.

[Try the memory calculator](#memory-lab) · [Jump to the quiz](#ai-quiz)

## 01 / What can AI do with that message?

**Artificial intelligence** is a broad term for systems that perform tasks such as recognising speech, predicting outcomes and generating text. **Machine learning** is one approach to AI. You give a system examples and a goal, and it learns patterns that help it handle new examples.

A rule can send every message containing “Wi-Fi” to the network team. A trained classifier might learn that “my laptop can’t see any networks” often belongs with desktop support. A **large language model**, or **LLM**, is a neural network trained on large amounts of text. It can draft a reply asking whether other devices are affected.

![Three routes for the Wi-Fi ticket. A rule matches a word, a classifier predicts a team, and a language model drafts a question.](/blog/ai/routes.svg)

For this ticket, I’d use the language model to draft the question. I’d still need a reply from the caller or evidence from monitoring before declaring an outage. A convincing sentence can be wrong. An invented detail in a fluent answer is often called a **hallucination**.

## 02 / How a model reads a sentence

A model first breaks text into **tokens**. A token can be a word, part of a word, a space joined to a word, or punctuation. Different tokenisers split the same sentence differently. Each token gets an ID that the model uses to look up a list of numbers called an **embedding**.

![An illustrative token split of “Wi-Fi is down.” with each token mapped to a short row of numbers.](/blog/ai/tokens.svg)

A neural network passes numbers through layers of connected calculations. Many modern LLMs organise those layers using an architecture called a **transformer**. In each layer, a mechanism called **attention** lets a token draw on relevant information from other tokens. Think about the word “down” in “the network is down” and “turn the volume down”. The surrounding words change what it means.

A text generator calculates scores for possible next tokens. A function called *softmax* turns those scores into probabilities. The system chooses a token, adds it to the sequence and repeats. Try changing just the first sentence below.

{% include ai/context.html %}

A model’s **context window** is its working limit for tokens. Instructions, the conversation, retrieved text and room for the reply all compete for that space. If you paste a long incident log, the model may have less room for the history that explains it.

## 03 / What does the “B” in 14B mean?

A **parameter** is a number the model learns during training. **Weights** are parameters that scale signals as they move through the network. A **bias** is another kind of parameter. It adds a baseline to the result. A model labelled *14B* has roughly **14 billion parameters**.

Let’s shrink that down to three numbers. Imagine a tiny model with two inputs. Is more than one device affected? Is there a client call coming up? Each “yes” is 1 and each “no” is 0. We multiply the inputs by their weights and add the bias.

{% include ai/weight.html %}

If the call is urgent but only one device is affected, giving urgency too much weight can send a single laptop issue to the network team. A real model can learn a similar shortcut when historical tickets are poorly labelled.

**Training** is how the numbers change. The model makes a prediction, a *loss function* measures its error, and backpropagation calculates how the loss responds to each parameter. An optimiser uses those gradients to adjust the parameters. The learning rate controls the size of the steps.

![Training loops through prediction, loss and a weight update. Inference uses the learned weights to answer a new question.](/blog/ai/training.svg)

For a language model, a common training task is predicting the next token in a sequence. Further training can help it follow instructions. **Inference** is when you use that trained model. Correcting a chatbot in a conversation can change the next answer through context, while the underlying weights usually stay the same.

## 04 / Why do graphics cards enter the picture?

Billions of weights mean a lot of multiplication and addition. Models arrange many of those numbers in rectangular grids called matrices. A single operation can involve thousands of similar calculations that can run in parallel.

![A CPU uses a few complex cores for varied tasks while a GPU divides similar calculations among many parallel units.](/blog/ai/parallel.svg)

A **CPU** is good at varied work and making decisions about what happens next. A **GPU** can apply the same operation to many pieces of data at once. Both can run models. The speed difference depends on the model, memory and software.

![Exploded illustration of a graphics card with fans above a heatsink, a processor and surrounding memory chips.](/blog/photos/ai-card.jpg)

The fans and heatsink carry heat away. Beneath them, the GPU does the maths and nearby **VRAM** chips hold the weights and working data. A higher clock speed means more cycles per second, but power and cooling affect how long a card can sustain that speed.

On NVIDIA cards, **CUDA cores** do general parallel arithmetic. **Tensor Cores** accelerate supported matrix operations. CUDA is also the name of NVIDIA’s computing platform. AMD offers **ROCm** on supported hardware. On Apple silicon, software can use **Metal** for GPU work or **MLX** for machine learning. Check that the software you plan to run supports the exact device.

## 05 / Same model, smaller footprint

Here’s the part that made the GPU question click for me. You can keep the number of parameters the same and change how many bits you set aside for each one.

![For 14 billion parameters, raw storage drops from 56 GB at 32 bits to 28 GB at 16 bits, 14 GB at 8 bits and 7 GB at 4 bits.](/blog/ai/precision.svg)

**Quantisation** maps numbers to a smaller set of possible values. Imagine recording a distance as 7 metres instead of 7.34 metres. The shorter version might be good enough for directions and useless for cutting a shelf.

- **FP32** uses 32 bits per floating-point number. **FP16** and **BF16** use 16 each. BF16 keeps a wider range of magnitudes than FP16, with less precision near a given value.
- **TF32** is a compute mode on supported NVIDIA GPUs. It lets certain matrix operations use reduced precision with FP32 data. It isn’t a smaller file format for downloading a model.
- **FP8** and **FP4** use 8 and 4 bits per value. FP8 generally preserves finer distinctions. A model labelled **Q4** uses a four-bit quantisation scheme, which can differ from native FP4. Extra scales and metadata also take space.

The arithmetic for a first estimate is straightforward. Multiply the parameter count by the bits per weight, then divide by eight to get bytes. For **14 billion × 4 ÷ 8**, that’s **7 billion bytes**, or **7 GB**.

{% include ai/memory.html %}

Why leave room? As an LLM generates text, it often stores information about earlier tokens in a **key-value cache**, or **KV cache**, to avoid recalculating it. That cache typically grows with the conversation. The software also needs temporary buffers, and your display may be using some VRAM already.

If you’re close to the limit, try a shorter context or a smaller model. Some runtimes can **offload** part of the work to the CPU and system RAM, often at a speed cost. On a unified-memory system, the CPU, GPU, operating system and applications share a pool. An 8 GB machine cannot give all 8 GB to the model.

## 06 / The older card question

Here are three desktop GPUs from different generations. Look at **capacity** first, then **bandwidth**. Capacity tells you how much fits. Bandwidth tells you how quickly the processor can read or write data in its own memory.

![Desktop GPU comparison. The RTX 5060 Ti 16 GB has 448 GB/s of bandwidth, the RTX 3090 24 GB has 936 GB/s, and the RTX 5090 32 GB has 1,792 GB/s.](/blog/ai/cards.svg)

For the RTX 3090, take the memory data rate of **19.5 gigabits per second per pin**, multiply by the **384-bit bus** and divide by 8. That gives **936 GB/s** of theoretical memory bandwidth. During single-user text generation, repeatedly reading the weights can be the bottleneck.

Now try **32B at four bits** in the calculator. The raw weights alone take 16 GB. A 16 GB card leaves practically no room for the rest. On a 24 GB RTX 3090, a suitable quantised version may fit entirely in VRAM. At eight bits the raw estimate jumps to 32 GB. That’s why the older card can be useful.

**TOPS** counts trillions of operations per second. **TFLOPS** counts trillions of floating-point operations per second. Compare figures at the same precision and with the same assumptions about sparsity, which allows hardware to skip certain zero values. Neither number tells you how fast your chatbot will type.

**PCIe** connects a discrete GPU to the rest of the computer. **NVLink** connects some compatible GPUs to one another. Two cards don’t automatically give every program one large memory pool. The software must know how to split the work.

## 07 / A five-minute test you can run

Pick a small model that fits on your machine. Give it the original ticket and this instruction.

> Ask one question that will help identify the scope of the issue. Don’t assume the cause. Use fewer than 20 words.

My benchmark answer would be *“Can anyone else nearby connect to the same Wi-Fi network?”*

Run the same prompt on two versions of the same model, one Q4 and one Q8. Keep the context setting and generation options the same. Try several runs after loading each model. Note memory use, time to the first token, tokens per second and whether the answer actually helps. I’d take the slower model if the faster one kept inventing outages.

### Further reading

[Google’s introduction to transformers](https://developers.google.com/machine-learning/crash-course/llm/transformers) · [Weights, bias and training](https://developers.google.com/machine-learning/crash-course/linear-regression) · [Hugging Face on the KV cache](https://huggingface.co/docs/transformers/kv_cache) · [NVIDIA’s Ampere specifications](https://www.nvidia.com/content/PDF/nvidia-ampere-ga-102-gpu-architecture-whitepaper-v2.pdf) · [GeForce 50 series specifications](https://www.nvidia.com/en-gb/geforce/graphics-cards/50-series/)

{% include ai/quiz.html %}
