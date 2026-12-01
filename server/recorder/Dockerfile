# مسجّل المحاضرات: متصفح خفي بيدخل المحاضرة كمستمع ويسجل الصوت بس، و ffmpeg بيحوله m4a
FROM mcr.microsoft.com/playwright:v1.64.1-noble
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN npm init -y >/dev/null && npm i --omit=dev playwright@1.64.1 >/dev/null
# مايك صامت للمسجّل نفسه (مش بيتكلم أبدًا)
RUN ffmpeg -loglevel error -f lavfi -i anullsrc=r=48000:cl=mono -t 5 /app/silence.wav
COPY recorder.mjs /app/recorder.mjs
CMD ["node", "/app/recorder.mjs"]
