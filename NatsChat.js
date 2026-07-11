import { useState, useEffect, useRef } from "react";
import { View, Text, TextInput, Button, FlatList } from "react-native";
import { consumerOpts } from "nats.ws";
import { getConnection } from "./natsClient";

const SUBJECT = "messages.gordon-manor";
const STREAM = "gordon_manor_chat";

export default function NatsChat() {
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState(null);
  const [text, setText] = useState("");
  const jsRef = useRef(null);

  useEffect(() => {
    let active = true;
    let sub;
    (async () => {
      try {
        const nc = await getConnection();

        // Make sure the server has a stream that STORES every chat message.
        // (Needs nats-server started with -js.) Creating it twice is harmless:
        // if another device already made it, info() succeeds and we move on.
        const jsm = await nc.jetstreamManager();
        try {
          await jsm.streams.info(STREAM);
        } catch {
          await jsm.streams.add({ name: STREAM, subjects: [SUBJECT] }).catch(() => {});
        }

        jsRef.current = nc.jetstream();

        // Ordered consumer, starting from the first stored message:
        // full history replays first, then live messages keep arriving.
        const opts = consumerOpts();
        opts.orderedConsumer();
        sub = await jsRef.current.subscribe(SUBJECT, opts);
        for await (const m of sub) {
          if (!active) break;
          setMessages((prev) => [...prev, new TextDecoder().decode(m.data)]);
        }
      } catch (e) {
        if (active) setError(String(e?.message ?? e));
      }
    })();
    return () => {
      active = false;
      if (sub) sub.unsubscribe();
    };
  }, []);

  async function send() {
    const js = jsRef.current;
    if (!js || !text.trim()) return;
    try {
      // js.publish waits for the server to confirm the message was stored.
      await js.publish(SUBJECT, new TextEncoder().encode(text));
      setText("");
    } catch (e) {
      setError(String(e?.message ?? e));
    }
  }

  return (
    <View style={{ flex: 1, padding: 40, gap: 8 }}>
      <Text style={{ fontSize: 20 }}>Gordon Manor Chat</Text>
      {error && <Text style={{ color: "crimson" }}>Chat error: {error}</Text>}
      <FlatList
        style={{ flex: 1 }}
        data={messages}
        keyExtractor={(_, i) => String(i)}
        renderItem={({ item }) => <Text style={{ paddingVertical: 4 }}>{item}</Text>}
      />
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="Type a message"
        style={{ borderWidth: 1, padding: 10 }}
      />
      <Button title="Send" onPress={send} />
    </View>
  );
}
