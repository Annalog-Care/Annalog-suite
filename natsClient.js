import { connect } from "nats.ws";

let connection = null;

// Every device connects to the SAME NATS server: the laptop's Wi-Fi LAN IP.
// If the laptop's IP changes (check with: hostname -I), update it here.
const HOST = "192.168.1.207";

export async function getConnection() {
  if (!connection) {
    connection = await connect({ servers: `ws://${HOST}:8080` });
    console.log("Connected to NATS at", HOST);
  }
  return connection;
}
