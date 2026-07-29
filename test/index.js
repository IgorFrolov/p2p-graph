/* eslint-disable no-var */

var assert = require('node:assert/strict')
var test = require('node:test')
var JSDOM = require('jsdom').JSDOM

var dom = new JSDOM('<!doctype html><body></body>', {
  pretendToBeVisual: true
})

global.document = dom.window.document
global.window = dom.window

var P2PGraph = require('..')
var graph = null

test.afterEach(function () {
  if (graph) graph.destroy()
  graph = null
  document.body.innerHTML = ''
})

test('throws a useful error when the root does not exist', function () {
  assert.throws(function () {
    return new P2PGraph('.missing')
  }, /root element does not exist/)
})

test('adds peers and rejects duplicate ids', function () {
  graph = createGraph()
  graph.add({ id: 'peer1', name: 'Peer 1' })

  assert.deepEqual(graph.list().map(function (peer) {
    return peer.id
  }), ['peer1'])
  assert.throws(function () {
    graph.add({ id: 'peer1', name: 'Duplicate' })
  }, /duplicate node/)
})

test('connects and disconnects peers by id', function () {
  graph = createGraphWithPeers()
  graph.connect('peer1', 'peer2')

  var link = graph.getLink('peer1', 'peer2')
  assert.equal(link.source.id, 'peer1')
  assert.equal(link.target.id, 'peer2')
  assert.equal(graph.hasLink('peer1', 'peer2'), true)
  assert.equal(graph.hasLink('peer2', 'peer1'), false)
  assert.equal(graph.areConnected('peer2', 'peer1'), true)
  assert.equal(typeof graph.areConnected('peer1', 'peer2'), 'boolean')

  graph.disconnect('peer1', 'peer2')

  assert.equal(graph.getLink('peer1', 'peer2'), null)
  assert.equal(graph.areConnected('peer1', 'peer2'), false)
})

test('removes all links connected to a removed peer', function () {
  graph = createGraphWithPeers()
  graph.add({ id: 'peer3', name: 'Peer 3' })
  graph.connect('peer1', 'peer2')
  graph.connect('peer2', 'peer3')

  graph.remove('peer2')

  assert.deepEqual(graph.list().map(function (peer) {
    return peer.id
  }), ['peer1', 'peer3'])
  assert.equal(graph._model.links.length, 0)
  assert.equal(graph.getLink('peer1', 'peer2'), null)
})

test('derives parent, child and connected peers from links', function () {
  graph = createGraphWithPeers()
  graph.connect('peer1', 'peer2')

  var peer1 = graph._getNode('peer1')
  var peer2 = graph._getNode('peer2')
  assert.equal(graph._connected(peer1, peer2), true)
  assert.equal(graph._childNodes(peer1).length, 1)
  assert.equal(graph._parentNodes(peer2).length, 1)
})

test('rate accepts finite non-negative numbers only', function () {
  graph = createGraphWithPeers()
  graph.connect('peer1', 'peer2')

  graph.rate('peer1', 'peer2', 0)
  assert.throws(function () {
    graph.rate('peer1', 'peer2', NaN)
  }, /finite non-negative number/)
  assert.throws(function () {
    graph.rate('peer1', 'peer2', Infinity)
  }, /finite non-negative number/)
})

test('destroy removes the graph but keeps the provided root', function () {
  graph = createGraph()
  var root = graph._root

  graph.destroy()
  graph = null

  assert.equal(document.body.contains(root), true)
  assert.equal(root.querySelector('svg'), null)
})

function createGraph () {
  var root = document.createElement('div')
  document.body.appendChild(root)
  return new P2PGraph(root)
}

function createGraphWithPeers () {
  var result = createGraph()
  result.add({ id: 'peer1', name: 'Peer 1' })
  result.add({ id: 'peer2', name: 'Peer 2' })
  return result
}
