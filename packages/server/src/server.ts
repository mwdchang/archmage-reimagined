/*
import { createServer } from 'http';
import { Server, Socket } from 'socket.io';

import { info } from './logger';

// Main update loop
const TICK = 1000 * 60 * 2; // Every two minute
const updateLoop = () => {
  info('Update loop');
  // TODO: Update everything
  setTimeout(updateLoop, TICK);
};
updateLoop();

const httpServer = createServer();
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

io.on('connection', (socket: Socket) => {
  console.log('connected', socket.id);
  socket.send({ message: 'hello there' })
});

httpServer.listen(3000);
*/

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { Request, Response } from 'express';
import bodyParser from 'body-parser';
import cookieParser from 'cookie-parser';

import { PGliteDataAdapter } from 'data-adapter/src/pglite-data-adapter';
import { Engine } from 'engine/src/engine';
import { MAX_AGE, verifyAccessToken } from 'shared/src/auth';
import { NameError } from 'shared/src/errors';


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DB_DIR = process.env.DB_DIR || './archmage-db';
const CLIENT_DIST_DIR = path.resolve(
  process.env.CLIENT_DIST_DIR || path.join(__dirname, '../../client/dist')
);

const app = express();
const router = express.Router();


app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(cookieParser());
app.use((req, res, next) => {
  if (req.path.startsWith('/api')) {
    return verifyAccessToken(req, res, next);
  }
  return next();
});

fs.mkdirSync(path.dirname(path.resolve(DB_DIR)), { recursive: true });
const dataAdapter = new PGliteDataAdapter(DB_DIR);
const engine = new Engine(dataAdapter);

router.post('/api/explore', async (req: Request, res: Response) => {
  let mage = await engine.getMageByUser(req.user.username);
  const { turns } = req.body;
  try {
    const landGained = await engine.exploreLand(mage, turns);

    mage = await engine.getMageByUser(req.user.username);
    res.status(200).json({ mage, landGained });
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});

router.post('/api/geld', async (req: Request, res: Response) => {
  let mage = await engine.getMageByUser(req.user.username);
  const { turns } = req.body;
  try {
    const geldGained = await engine.gelding(mage, turns);

    mage = await engine.getMageByUser(req.user.username);
    res.status(200).json({ mage, geldGained });
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});

router.post('/api/charge', async (req: Request, res: Response) => {
  let mage = await engine.getMageByUser(req.user.username);
  const { turns } = req.body;
  try {
    const manaGained = await engine.manaCharge(mage, turns);

    mage = await engine.getMageByUser(req.user.username);
    res.status(200).json({ mage, manaGained });
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});

router.post('/api/build', async (req: Request, res: Response) => {
  let mage = await engine.getMageByUser(req.user.username);
  const payload = req.body;
  try {
    await engine.build(mage, payload);

    mage = await engine.getMageByUser(req.user.username);
    res.status(200).json({ mage });
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});

router.post('/api/destroy', async (req: Request, res: Response) => {
  let mage = await engine.getMageByUser(req.user.username);
  const payload = req.body;
  try {
    await engine.destroy(mage, payload);

    mage = await engine.getMageByUser(req.user.username);
    res.status(200).json({ mage });
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});

router.get('/api/ranklist', async (_req: Request, res: Response) => {
  const rankList = await engine.rankList('');
  res.status(200).json({ rankList });
});

router.post('/api/spell', async (req: Request, res: Response) => {
  let mage = await engine.getMageByUser(req.user.username);
  const { spellId, num, target } = req.body;
  const result = await engine.castSpell(mage, spellId, num, target);

  mage = await engine.getMageByUser(req.user.username);
  res.status(200).json({ result, mage });
});

router.post('/api/dispel', async (req: Request, res: Response) => {
  let mage = await engine.getMageByUser(req.user.username);
  const { enchantId, mana } = req.body;
  try {
    const result = await engine.dispel(mage, enchantId, mana);

    mage = await engine.getMageByUser(req.user.username);
    res.status(200).json({ result, mage });
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});

router.post('/api/defence-assignment', async (req: Request, res: Response) => {
  let mage = await engine.getMageByUser(req.user.username);
  const assignment = req.body;

  await engine.setAssignment(mage, assignment);
  mage = await engine.getMageByUser(req.user.username);
  res.status(200).json({ mage });
});

router.post('/api/recruitments', async (req: Request, res: Response) => {
  const mage = await engine.getMageByUser(req.user.username);
  const body = req.body;

  try {
    await engine.setRecruitments(mage, body.recruitments);
    res.status(200).json({ mage });
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});

router.post('/api/disband', async (req: Request, res: Response) => {
  let mage = await engine.getMageByUser(req.user.username);
  const body = req.body;

  try {
    await engine.disbandUnits(mage, body.disbands);

    mage = await engine.getMageByUser(req.user.username);
    res.status(200).json({ mage });
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});

router.post('/api/item', async (req: Request, res: Response) => {
  let mage = await engine.getMageByUser(req.user.username);
  const { itemId, num, target } = req.body;
  const r = await engine.useItem(mage, itemId, num, target);

  mage = await engine.getMageByUser(req.user.username);
  res.status(200).json({ r, mage });
});


router.post('/api/research', async (req: Request, res: Response) => {
  let mage = await engine.getMageByUser(req.user.username);
  const { magic, focus, turns } = req.body;

  try {
    const result = await engine.research(mage, magic, focus, turns);

    mage = await engine.getMageByUser(req.user.username);
    res.status(200).json({ result, mage });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.post('/api/war', async (req: Request, res: Response) => {
  let mage = await engine.getMageByUser(req.user.username);
  const { spellId, itemId, stackIds, targetId, battleType } = req.body;

  // Do not proceed if there are errors
  const errors = await engine.preBattleCheck(mage, +targetId, battleType);
  if (errors.length > 0) {
    res.status(200).json({ errors, reportId: null, mage });
    return;
  }

  try {
    const result = await engine.doBattle(mage, +targetId, battleType, stackIds, spellId, itemId);
    mage = await engine.getMageByUser(req.user.username);
    res.status(200).json({ errors: result.errors, reportId: result.battleReport?.id, mage });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }

});

router.get('/api/report/:id', async (req: Request<{ id: string }>, res: Response) => {
  const mage = await engine.getMageByUser(req.user.username);
  const reportId = req.params.id;
  const report = await engine.getBattleReport(mage, reportId);
  res.status(200).json({ report });
});


interface MageBattlesQuery {
  targetId: string;
  window: string;
}
router.get('/api/mage-battles', async (req: Request<{}, {}, {}, MageBattlesQuery>, res: Response) => {
  const mage = await engine.getMageByUser(req.user.username);
  const battles = await engine.getMageBattles(mage, {
    targetId: Number(req.query.targetId),
    window: Number(req.query.window)
  });
  res.status(200).json({ battles });
});


router.get('/api/chronicles', async (req: Request, res: Response) => {
  const mage = await engine.getMageByUser(req.user.username);
  const chronicles = await engine.getChronicles(mage);
  res.status(200).json({ chronicles });
})


router.post('/api/register', async (req: Request, res: Response) => {
  const { username, password } = req.body;

  try {
    const { user } = await engine.register(username, password);
    res.cookie('amr-jwt', user.token, {
      httpOnly: true,
      maxAge: MAX_AGE * 1000
    });
    console.log('register', user.username);
    res.status(200).json({ username: user.username });
  } catch (err) {
    if (err instanceof NameError) {
      res.status(409).json({ error: err.message });
    }
  }
});

router.post('/api/login', async (req: Request, res: Response) => {
  const { username, password } = req.body;
  const { user } = await engine.login(username, password);

  if (!user) {
    return res.status(200).json(null);
  }

  res.cookie('amr-jwt', user.token, {
    httpOnly: true,
    maxAge: MAX_AGE * 1000
  });
  res.status(200).json({ username: user.username });
});

router.post('/api/logout', async (_req: Request, res: Response) => {
  res.clearCookie('amr-jwt');
  res.status(200).json({})
});

router.get('/api/login-check', async (req: Request, res: Response) => {
  if (req.user && req.user.username) {
    res.status(200).json({ username: req.user.username });
  } else {
    res.status(400).json({ message: 'something weird happened' });
  }
});


router.post('/api/mage', async (req: Request, res: Response) => {
  const username = req.user.username;
  const { mageName, magic } = req.body;
  if (username && magic) {
    const mage = await engine.createNewMage(username, mageName, magic);
    res.status(200).json({ mage });
  }
});

router.get('/api/mage', async (req: Request, res: Response) => {
  // console.log('cookies!!! ', req.user.username);
  const mage = await engine.getMageByUser(req.user.username);
  res.status(200).json({ mage });
});

router.delete('/api/mage', async (req: Request, res: Response) => {
  const mage = await engine.getMageByUser(req.user.username);

  try {
    if (mage) {
      await engine.removeMage(mage);
    }
    res.status(200).json({});
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});


router.get('/api/search-mage', async (req: Request<{}, {}, {}, { searchStr: string }>, res: Response) => {
  const mage = await engine.getMageByUser(req.user.username);
  if (!mage) {
    res.status(401).json({ message: 'Must login to access search capabilities' });
  }

  const searchStr = req.query.searchStr;
  const results = await engine.findMages(searchStr);
  res.status(200).json(results);
});


router.get('/api/mage/:id', async (req: Request, res: Response) => {
  const id = +(req.params.id);
  const mage = await engine.getMageSummary(id);
  res.status(200).json({ mageSummary: mage });
});

router.post('/api/mages', async (req: Request, res: Response) => {
  const { ids } = req.body;
  const mages = await engine.getMages(ids);
  res.status(200).json({ mages });
});

router.get('/api/game-table', async (_req: Request, res: Response) => {
  const settings = await engine.getGameTable();
  res.status(200).json(settings);
});

router.get('/api/server-clock', async (_req: Request, res: Response) => {
  const clock = await engine.getServerClock();
  res.status(200).json(clock);
});

router.get('/api/market-prices', async (_req: Request, res: Response) => {
  const result = await engine.getMarketPrices();
  res.status(200).json(result);
})

router.get('/api/market-items', async (_req: Request, res: Response) => {
  const result = await engine.getMarketItems();
  res.status(200).json(result);
});

router.get('/api/market-bids/:priceId', async (req: Request<{ priceId: string }>, res: Response) => {
  // const id = req.params.priceId;
  // const result = await engine.getMarketBids(id);
  // res.status(200).json(result);

  const ids = req.params.priceId.split(',').map(d => d.trim());
  let result = [];
  for (const id of ids) {
    const r = await engine.getMarketBids(id);
    result = result.concat(r);
  }
  res.status(200).json(result);
});

router.post('/api/market-bids', async (req: Request, res: Response) => {
  const bids = req.body;
  let mage = await engine.getMageByUser(req.user.username);
  mage = await engine.makeMarketBids(mage.id, bids);

  res.status(200).json({ mage });
});


router.post('/api/sell-item', async (req: Request, res: Response) => {
  let mage = await engine.getMageByUser(req.user.username);

  try {
    const sellItems = req.body;
    mage = await engine.sellItems(mage.id, sellItems);
    res.status(200).json({ mage });
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});


router.post('/api/skill', async (req: Request, res: Response) => {
  const { skillId } = req.body;
  let mage = await engine.getMageByUser(req.user.username);

  try {
    mage = await engine.addSkill(mage, skillId);
    res.status(200).json({ mage });
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});


router.post('/api/mails', async (req: Request, res: Response) => {
  const mail = req.body.mail;
  let mage = await engine.getMageByUser(req.user.username);

  try {
    const result = await engine.saveMail(mage, mail);
    res.status(200).json(result);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }

});

router.get('/api/mails', async (req: Request, res: Response) => {
  let mage = await engine.getMageByUser(req.user.username);
  const mails = await engine.getMails(mage);
  res.status(200).json({ mails });
});

router.post('/api/read-mails', async (req: Request, res: Response) => {
  let mage = await engine.getMageByUser(req.user.username);
  const ids = req.body.ids;
  await engine.markAsRead(mage, ids);
  res.status(200).json({});
});

router.post('/api/delete-mails', async (req: Request, res: Response) => {
  let mage = await engine.getMageByUser(req.user.username);
  const ids = req.body.ids;
  await engine.deleteMails(mage, ids);
  res.status(200).json({});
});

// router.route('/api/test').get(verifyAccessToken, async (req: any, res) => {
//   console.log('cookies!!! ', req.user);
//   res.status(200).json({ user: req.user });
// });
//

app.use(router);

const clientIndexHtml = path.join(CLIENT_DIST_DIR, 'index.html');
if (fs.existsSync(clientIndexHtml)) {
  app.use(express.static(CLIENT_DIST_DIR));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      return res.sendFile(clientIndexHtml);
    }
    return next();
  });
}

app.listen(PORT, () => {
  console.log(`App is listening on port ${PORT}`);
  console.log('================================');
  console.log('Archmage Reimagined');
  console.log('================================');
});


// Simple parsing
const restart = process.argv[2] || 'false';

async function run() {
  await engine.initialize(restart === 'true' ? true : false);
}

run();
