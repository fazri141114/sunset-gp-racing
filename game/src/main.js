// main.js — bootstrap: build the canvas, create the game, stage a
// screenshot scene when ?shot= is given, and start the loop.
import { createGame } from './game.js';
import { VIEW } from './config.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const game = createGame(canvas);
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) game.applyShot(shot);
game.start();
