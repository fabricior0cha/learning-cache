import http from "http";
import { Client } from "pg";
import { createClient } from "redis";

function getDatabaseConfig() {
  return {
    user: "local_user",
    password: "local_password",
    database: "postgres",
    port: 5433,
  };
}

async function getUsersFromDatabase() {
  console.log("Connecting to the database...");
  const client = new Client(getDatabaseConfig());
  await client.connect();

  const res = await client.query("SELECT * FROM users");

  await client.end();

  return res.rows;
}

async function getUserByIdFromDatabase(userId) {
  console.log(`Connecting to the database to fetch user with ID: ${userId}...`);
  const client = new Client(getDatabaseConfig());
  await client.connect();

  const res = await client.query("SELECT * FROM users WHERE id = $1", [userId]);

  await client.end();

  return res.rows[0];
}

async function getUsers(req, res) {
  try {
    const users = await getUsersFromDatabase();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(users));
  } catch (error) {
    console.error("Error fetching users:", error);
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Internal Server Error" }));
  }
}

async function getUserById(req, res) {
  const userId = req.url.split("/").pop();
  try {
    const redis = createClient({
      url: "redis://localhost:6379",
    });
    await redis.connect();
    let user = await redis.hGetAll(`user:${userId}`);
    console.log(
      Object.keys(user).length === 0 ? "Cache miss" : "Cache hit",
      `for user ID: ${userId}`,
    );

    if (!user || Object.keys(user).length === 0) {
      user = await getUserByIdFromDatabase(userId);
      redis.hSet(`user:${userId}`, user);
    }

    if (user) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(user));
    } else {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "User not found" }));
    }
  } catch (error) {
    console.error("Error fetching user:", error);
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Internal Server Error" }));
  }
}

async function createUser(req, res) {
  let body = "";
  req.on("data", (chunk) => {
    body += chunk.toString();
  });

  req.on("end", async () => {
    try {
      const { name, email } = JSON.parse(body);
      const client = new Client(getDatabaseConfig());
      await client.connect();
      const result = await client.query(
        "INSERT INTO users (name, email) VALUES ($1, $2) RETURNING *",
        [name, email],
      );
      await client.end();
      const newUser = result.rows[0];

      // Update cache
      const redis = createClient();
      await redis.connect();
      await redis.hSet(`user:${newUser.id}`, newUser);
      res.writeHead(201, { "Content-Type": "application/json" });
      res.end(JSON.stringify(newUser));
    } catch (error) {
      console.error("Error creating user:", error);
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Internal Server Error" }));
    }
  });
}

function main() {
  //Start a new http server using module http
  const server = http.createServer((req, res) => {
    const ini = process.hrtime.bigint();
    res.on("finish", () => {
      const final = process.hrtime.bigint();
      const duration = Number(final - ini) / 1e6;
      console.log(`Request processed in ${duration.toFixed(2)} ms`);
    });

    if (req.url === "/users" && req.method === "GET") {
      console.log("Received request for /users");
      getUsers(req, res);
    } else if (req.url.startsWith("/users/") && req.method === "GET") {
      console.log(`Received request for ${req.url}`);
      getUserById(req, res);
    } else if (req.url === "/users" && req.method === "POST") {
      console.log(`Received request for ${req.url}`);
      createUser(req, res);
    } else {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Not Found" }));
    }
  });

  server.listen(3000, () => {
    console.log("Server is listening on port 3000");
  });
}

main();
