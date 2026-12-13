const mongoose = require('mongoose');

// Tests use a separate database so they never touch real data.
// Locally this is the MongoDB Docker container; in CI it is a MongoDB service container.
const baseUri = process.env.MONGO_TEST_URI || 'mongodb://127.0.0.1:27017/cinema_test';

// Jest runs test files in parallel workers. Each worker gets its own database
// (cinema_test_1, cinema_test_2, ...) so one file clearing data can't break another.
const uri = `${baseUri}_${process.env.JEST_WORKER_ID || '1'}`;

async function connect() {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
}

async function clear() {
  for (const collection of Object.values(mongoose.connection.collections)) {
    await collection.deleteMany({});
  }
}

async function close() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}

module.exports = { connect, clear, close };
