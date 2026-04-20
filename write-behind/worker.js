import amqp from "amqplib";
import { Client } from "pg";

function getDatabaseConfig() {
  return {
    user: "local_user",
    password: "local_password",
    database: "postgres",
    port: 5433,
  };
}

async function createUser(user) {
  console.log(
    `Connecting to the database to create user: ${JSON.stringify(user)}...`,
  );
  const client = new Client(getDatabaseConfig());
  await client.connect();
  await client.query(
    "INSERT INTO users (id, name, email) VALUES ($1, $2, $3) RETURNING *",
    [user.id, user.name, user.email],
  );
  await client.end();
  console.log(`User created: ${JSON.stringify(user)}`);
}

async function main() {
  const connection = await amqp.connect("amqp://localhost:5672");
  const channel = await connection.createChannel();

  const queue = "user_updates";
  await channel.assertQueue(queue, { durable: true });
  console.log(`Waiting for messages in queue: ${queue}...`);
  channel.consume(queue, async (msg) => {
    if (msg !== null) {
      const data = JSON.parse(msg.content.toString());
      console.log(`Processing message: ${JSON.stringify(data)}`);
      await createUser(data);
      channel.ack(msg);
    }
  });
}

main();
