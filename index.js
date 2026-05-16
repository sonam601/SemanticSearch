import express from 'express';
import router from './routes/route.js';
import bodyParser from 'body-parser';
import morgan from 'morgan';

const app = express();
const PORT = 3000;

app.use(bodyParser.json());
app.use(morgan('dev'));

app.get('/', (req, res) => {
  res.send('Hello, World!');
});

app.use('/api', router);

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});