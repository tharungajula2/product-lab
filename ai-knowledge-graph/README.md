# AI Knowledge Graph

A personal study system for AI engineering: a curriculum and Markdown notes compiled into a browsable graph and note reader.

## What's inside

- A D3 graph of the curriculum with ring and force-directed views, search and node details.
- A chapter library with filters, and an in-page note reader with backlinks.
- A Node build step that parses the curriculum and notes, resolves wikilinks and writes JSON and HTML.
- Helper scripts for adding and checking notes.

## Status

Prototype. The static site builds and runs locally; the notes are personal study material.

## Built with

Node.js, D3, plain HTML, CSS and JavaScript.

## Run it

```
npm run build-brain
npm run serve
```

Then open http://localhost:8080.
