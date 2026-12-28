const {buildSync} = require('esbuild')
const {ShaderLib, ShaderChunk, REVISION} = require('three')
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const game = fs.readFileSync(path.join(root, 'game.js'), 'utf8')
const names = new Set([...game.matchAll(/\bT\.(\w+)/g)].map(m => m[1]))
function expand(shader) {
  return shader.replace(/^[ \t]*#include +<([\w./]+)>/gm, (_, id) => {
    if (typeof ShaderChunk[id] !== 'string') throw Error('Missing chunk: '+id)
    return expand(ShaderChunk[id])
  })
}
const source = [
  "import { ShaderLib } from 'three';",
  "export { ShaderChunk, ShaderLib, REVISION, "+ [...names].join(',') +" } from 'three';"
]
for (const key of ['vertexShader','fragmentShader']) {
  for (const name of ['physical','lambert']) {
    const shader = expand(ShaderLib[name][key])
    if (shader.includes('#include')) throw Error('Unexpanded shader: '+name)
    source.push('ShaderLib.'+name+'.'+key+'='+JSON.stringify(shader)+';')
  }
  source.push('ShaderLib.standard.'+key+'=ShaderLib.physical.'+key+';')
}
buildSync({
  stdin:{contents:source.join('\n'),resolveDir:__dirname,sourcefile:'aura-three.js'},
  bundle:true, format:'iife', globalName:'THREE', minify:true, target:'es2020',
  banner:{js:'/*! Three.js r'+REVISION+' | Copyright 2010-2023 Three.js Authors | MIT, see LICENSE */'},
  outfile:path.join(root,'three.min.js')
})
