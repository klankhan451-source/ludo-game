/* =====================================================================
   Ludo — pure game logic (no DOM, no Firebase).
   Used by index.html in the browser and by test-logic.js in Node.

   Board model
   -----------
   - Main track: 52 cells (TRACK), listed as [row, col] on a 15x15 grid.
   - Each colour has a start index on the track:
       red 0, green 13, yellow 26, blue 39.
   - Safe (star / start) track indices: 0, 8, 13, 21, 26, 34, 39, 47.
   - A token's `pos` is its personal progress:
       -1      = in base (yard)
       0..50   = on the main track at TRACK[(start + pos) % 52]
       51..55  = in its colour's home column (HOME_COLS[color][pos-51])
       56      = finished (home) — needs an exact roll to land on
   - Rules implemented:
       * roll 6 to bring a token out of base
       * roll 6 = extra turn
       * three consecutive 6s forfeit the turn (the third 6 is void)
       * landing on an opponent token on a non-safe track cell captures
         it (ALL opponent tokens on that cell go back to base)
       * tokens on safe cells cannot be captured
       * exact roll required to finish (pos + roll must be <= 56)
       * no blockade rule (simplification — see README)
       * play continues until every player but one has finished;
         final ranks are recorded in state.ranks
   ===================================================================== */
(function (root) {
  'use strict';

  var TRACK = [
    [6,1],[6,2],[6,3],[6,4],[6,5],
    [5,6],[4,6],[3,6],[2,6],[1,6],[0,6],
    [0,7],[0,8],
    [1,8],[2,8],[3,8],[4,8],[5,8],
    [6,9],[6,10],[6,11],[6,12],[6,13],[6,14],
    [7,14],[8,14],
    [8,13],[8,12],[8,11],[8,10],[8,9],
    [9,8],[10,8],[11,8],[12,8],[13,8],[14,8],
    [14,7],[14,6],
    [13,6],[12,6],[11,6],[10,6],[9,6],
    [8,5],[8,4],[8,3],[8,2],[8,1],[8,0],
    [7,0],[6,0]
  ];

  var STARTS = { red: 0, green: 13, yellow: 26, blue: 39 };
  var SAFE = { 0: 1, 8: 1, 13: 1, 21: 1, 26: 1, 34: 1, 39: 1, 47: 1 };
  var COLORS = ['red', 'green', 'yellow', 'blue'];

  var HOME_COLS = {
    red:    [[7,1],[7,2],[7,3],[7,4],[7,5]],
    green:  [[1,7],[2,7],[3,7],[4,7],[5,7]],
    yellow: [[7,13],[7,12],[7,11],[7,10],[7,9]],
    blue:   [[13,7],[12,7],[11,7],[10,7],[9,7]]
  };

  var FINISH = 56;

  function trackIndex(color, pos) {
    return (STARTS[color] + pos) % 52;
  }
  function isSafeTrack(idx) { return !!SAFE[idx]; }

  /* playerDefs: [{id, name, color, type:'human'|'ai'}] — 2..4 players,
     colours must be distinct and are used in the given order. */
  function createGame(playerDefs) {
    if (!playerDefs || playerDefs.length < 2 || playerDefs.length > 4) {
      throw new Error('Ludo needs 2-4 players');
    }
    var players = playerDefs.map(function (d, i) {
      return {
        id: d.id || ('p' + i),
        name: d.name || ('Player ' + (i + 1)),
        color: d.color || COLORS[i],
        type: d.type || 'human',
        tokens: [-1, -1, -1, -1],
        rank: null
      };
    });
    return {
      v: 1,
      players: players,
      turn: 0,          // index into players
      phase: 'roll',    // 'roll' | 'move' | 'over'
      dice: null,       // last rolled value (awaiting a move)
      sixes: 0,         // consecutive sixes in the current turn chain
      ranks: [],        // player indices in finishing order
      moves: 0,         // total moves made (sanity / stats)
      log: []
    };
  }

  function playerFinished(p) {
    return p.tokens.every(function (t) { return t === FINISH; });
  }

  function activePlayers(state) {
    return state.players.filter(function (p) { return p.rank === null; });
  }

  function legalMoves(state, pi, roll) {
    var p = state.players[pi];
    var out = [];
    if (!p || p.rank !== null) return out;
    for (var ti = 0; ti < 4; ti++) {
      var pos = p.tokens[ti];
      if (pos === FINISH) continue;
      if (pos === -1) { if (roll === 6) out.push(ti); continue; }
      if (pos + roll <= FINISH) out.push(ti);
    }
    return out;
  }

  function nextTurn(state) {
    var n = state.players.length;
    for (var step = 1; step <= n; step++) {
      var idx = (state.turn + step) % n;
      if (state.players[idx].rank === null) { state.turn = idx; break; }
    }
    state.phase = 'roll';
    state.dice = null;
    state.sixes = 0;
  }

  function finishIfDone(state, pi, events) {
    var p = state.players[pi];
    if (p.rank === null && playerFinished(p)) {
      p.rank = state.ranks.length + 1;
      state.ranks.push(pi);
      events.push({ type: 'player-finished', player: pi, rank: p.rank });
      // Game over when only one unfinished player remains.
      var remaining = activePlayers(state);
      if (remaining.length <= 1) {
        if (remaining.length === 1) {
          var last = state.players.indexOf(remaining[0]);
          remaining[0].rank = state.ranks.length + 1;
          state.ranks.push(last);
          events.push({ type: 'player-finished', player: last, rank: remaining[0].rank });
        }
        state.phase = 'over';
        events.push({ type: 'game-over', ranks: state.ranks.slice() });
      }
    }
  }

  /* Roll the dice for the current player.
     rng: function returning [0,1). Returns {value, events, moves}. */
  function rollDice(state, rng) {
    if (state.phase !== 'roll') throw new Error('rollDice: not in roll phase');
    var pi = state.turn;
    var value = 1 + Math.floor(rng() * 6);
    var events = [{ type: 'roll', player: pi, value: value }];

    if (value === 6) {
      state.sixes += 1;
      if (state.sixes >= 3) {
        // Third consecutive 6 — turn forfeited, roll is void.
        events.push({ type: 'forfeit', player: pi });
        nextTurn(state);
        return { value: value, events: events, moves: [] };
      }
    } else {
      state.sixes = 0;
    }

    var moves = legalMoves(state, pi, value);
    if (moves.length === 0) {
      events.push({ type: 'no-move', player: pi, value: value });
      nextTurn(state);
      return { value: value, events: events, moves: [] };
    }
    state.dice = value;
    state.phase = 'move';
    return { value: value, events: events, moves: moves };
  }

  /* Move token `ti` of the current player using state.dice.
     Returns events. Extra turn only on a rolled 6. */
  function performMove(state, ti) {
    if (state.phase !== 'move') throw new Error('performMove: not in move phase');
    var pi = state.turn;
    var p = state.players[pi];
    var roll = state.dice;
    var legal = legalMoves(state, pi, roll);
    if (legal.indexOf(ti) === -1) throw new Error('performMove: illegal token ' + ti);

    var events = [];
    var from = p.tokens[ti];
    var to = (from === -1) ? 0 : from + roll;
    p.tokens[ti] = to;
    state.moves += 1;
    events.push({ type: 'move', player: pi, token: ti, from: from, to: to });

    // Capture: landing on the main track.
    if (to >= 0 && to <= 50) {
      var idx = trackIndex(p.color, to);
      if (!isSafeTrack(idx)) {
        state.players.forEach(function (op, oi) {
          if (oi === pi || op.rank !== null) return;
          op.tokens.forEach(function (opos, oti) {
            if (opos >= 0 && opos <= 50 && trackIndex(op.color, opos) === idx) {
              op.tokens[oti] = -1;
              events.push({ type: 'capture', by: pi, victim: oi, victimToken: oti, at: idx });
            }
          });
        });
      }
    }

    if (to === FINISH) events.push({ type: 'token-home', player: pi, token: ti });

    state.dice = null;
    finishIfDone(state, pi, events);

    if (state.phase !== 'over') {
      if (roll === 6) {
        state.phase = 'roll'; // extra turn — same player, sixes chain kept
        events.push({ type: 'extra-turn', player: pi });
      } else {
        nextTurn(state);
      }
    }
    return events;
  }

  /* ---------------- AI ----------------
     Sensible heuristics, scored per legal move:
       leave base on a 6 ............ +100
       capture an opponent .......... +90
       finish a token ............... +80
       land on a safe cell .......... +40
       escape a threatened cell ..... +35
       enter home column ............ +25
       progress (pos gained) ........ +pos/4
       land on a threatened cell .... -30
       break up own safe stack ...... -5
  */
  function threatened(state, pi, pos) {
    // Is a token of player pi at personal-progress `pos` in danger?
    if (pos < 0 || pos > 50) return false;
    var idx = trackIndex(state.players[pi].color, pos);
    if (isSafeTrack(idx)) return false;
    var danger = false;
    state.players.forEach(function (op, oi) {
      if (oi === pi || op.rank !== null) return;
      op.tokens.forEach(function (opos) {
        if (opos < 0 || opos > 50) return;
        var oidx = trackIndex(op.color, opos);
        var dist = (idx - oidx + 52) % 52;
        if (dist >= 1 && dist <= 6) danger = true;
      });
    });
    return danger;
  }

  function aiChooseMove(state, pi, roll) {
    var moves = legalMoves(state, pi, roll);
    if (!moves.length) return -1;
    var p = state.players[pi];
    var best = moves[0], bestScore = -Infinity;
    moves.forEach(function (ti) {
      var from = p.tokens[ti];
      var to = (from === -1) ? 0 : from + roll;
      var s = Math.random() * 2; // tiny jitter so AIs differ
      if (from === -1) s += 100;
      if (to === FINISH) s += 80;
      if (to > 50 && from <= 50 && from !== -1) s += 25;
      if (to >= 0 && to <= 50) {
        var idx = trackIndex(p.color, to);
        if (isSafeTrack(idx)) s += 40;
        else {
          // capture?
          state.players.forEach(function (op, oi) {
            if (oi === pi) return;
            op.tokens.forEach(function (opos) {
              if (opos >= 0 && opos <= 50 && trackIndex(op.color, opos) === idx) s += 90;
            });
          });
          if (threatened(state, pi, to)) s -= 30;
        }
      }
      if (from >= 0 && threatened(state, pi, from)) s += 35;
      s += to / 4; // prefer advancing the token closest to home
      if (s > bestScore) { bestScore = s; best = ti; }
    });
    return best;
  }

  var api = {
    TRACK: TRACK, STARTS: STARTS, SAFE: SAFE, COLORS: COLORS,
    HOME_COLS: HOME_COLS, FINISH: FINISH,
    trackIndex: trackIndex, isSafeTrack: isSafeTrack,
    createGame: createGame, legalMoves: legalMoves,
    rollDice: rollDice, performMove: performMove,
    aiChooseMove: aiChooseMove, playerFinished: playerFinished
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.LudoLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
