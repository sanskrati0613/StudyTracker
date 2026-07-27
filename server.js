const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();

const PORT = 3001;

const DATA_FILE = path.join(__dirname, "data", "tracker-data.json");

app.use(express.json());

app.use(express.static(__dirname));

app.get("/api/data", (req, res) => {

    if (!fs.existsSync(DATA_FILE)) {

        fs.writeFileSync(DATA_FILE, "{}");

    }

    const data = fs.readFileSync(DATA_FILE, "utf8");

    res.send(data);

});

app.post("/api/save", (req, res) => {

    fs.writeFileSync(

        DATA_FILE,

        JSON.stringify(req.body, null, 2)

    );

    res.json({

        success: true

    });

});

app.listen(PORT, () => {

    console.log(

        `Server running at http://localhost:${PORT}`

    );

});