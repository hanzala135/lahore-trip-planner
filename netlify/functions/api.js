/* Netlify Function: runs the same Express backend (server/server.js) as a serverless function.
   Netlify's file system is read-only, so alert state is kept in /tmp (it resets when the function restarts). */
process.env.TP_DB = process.env.TP_DB || "/tmp/tp-db.json";
const serverless = require("serverless-http");
const app = require("../../server/server.js");
module.exports.handler = serverless(app);
