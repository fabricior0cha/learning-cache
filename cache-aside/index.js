import http from "http";
import { Client } from "pg";

const cache = new Map();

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
    let user = cache.get(`user:${userId}`);

    if (!user) {
      console.log(`Cache miss for user ID: ${userId}`);
      user = await getUserByIdFromDatabase(userId);
      cache.set(`user:${userId}`, user);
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
