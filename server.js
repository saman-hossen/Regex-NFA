// Run:  npm init -y && npm install express
//       node server.js
// Put regex-to-nfa.html in a folder named "public" next to this file.

const express = require('express');
const { regexToNFA, accepts } = require('./regex-nfa');

const app = express();
app.use(express.json());
app.use(express.static('public'));

// POST /api/nfa   { "regex": "(a|b)*abb" }
app.post('/api/nfa', (req, res) => {
  try {
    res.json(regexToNFA(req.body.regex));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// POST /api/test  { "regex": "(a|b)*abb", "input": "abababb" }
app.post('/api/test', (req, res) => {
  try {
    const nfa = regexToNFA(req.body.regex);
    res.json({ accepted: accepts(nfa, req.body.input || '') });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.listen(3000, () => console.log('http://localhost:3000'));
