export const POSTERS = [
  { id: 1, name: 'Poster A', cls: 'poster-bg-1', keywords: ['purple', 'abstract', 'geometric', 'futuristic', 'dark', 'minimal', 'gradient', 'vibrant', 'neon', 'surreal'] },
  { id: 2, name: 'Poster B', cls: 'poster-bg-2', keywords: ['ocean', 'calm', 'blue', 'serene', 'coastal', 'depth', 'flow', 'aquatic', 'cool', 'atmospheric'] },
  { id: 3, name: 'Poster C', cls: 'poster-bg-3', keywords: ['bold', 'energetic', 'fire', 'warning', 'contrast', 'intense', 'warm', 'dynamic', 'powerful', 'vivid'] },
  { id: 4, name: 'Poster D', cls: 'poster-bg-4', keywords: ['nature', 'organic', 'earth', 'green', 'growth', 'botanical', 'fresh', 'natural', 'eco', 'peaceful'] },
  { id: 5, name: 'Poster E', cls: 'poster-bg-5', keywords: ['minimal', 'clean', 'warm', 'simple', 'editorial', 'neutral', 'elegant', 'refined', 'sparse', 'balanced'] },
  { id: 6, name: 'Poster F', cls: 'poster-bg-6', keywords: ['stark', 'contrast', 'typographic', 'bold', 'graphic', 'high-impact', 'monochrome', 'dramatic', 'sharp', 'intense'] },
  { id: 7, name: 'Poster G', cls: 'poster-bg-7', keywords: ['mystic', 'cosmic', 'deep', 'otherworldly', 'dark', 'dreamy', 'ethereal', 'space', 'nebula', 'transcendent'] },
  { id: 8, name: 'Poster H', cls: 'poster-bg-8', keywords: ['sunset', 'warm', 'golden', 'horizon', 'glow', 'dusk', 'amber', 'soft', 'gradient', 'nostalgic'] },
  { id: 9, name: 'Poster I', cls: 'poster-bg-9', keywords: ['cyber', 'tech', 'digital', 'electric', 'circuit', 'data', 'neon', 'grid', 'matrix', 'signal'] },
  { id: 10, name: 'Poster J', cls: 'poster-bg-10', keywords: ['luxury', 'gold', 'premium', 'prestige', 'metallic', 'glossy', 'rich', 'opulent', 'regal', 'exclusive'] },
];

export const QUIZ = [
  { id: 1, q: 'How many distinct visual layers or depth planes were present in the poster?', opts: ['1 — completely flat', '2 — foreground and background', '3 — foreground, midground, background', '4 or more overlapping layers'], correct: 2 },
  { id: 2, q: 'Which edge of the poster had the highest visual weight or density?', opts: ['Top-left quadrant', 'Bottom-right quadrant', 'Center — weight was concentrated inward', 'Evenly distributed across all edges'], correct: 1 },
  { id: 3, q: 'What was the approximate ratio of negative space to content?', opts: ['More than 60% negative space', 'Roughly 50/50 balance', 'Less than 30% negative space', 'Almost no negative space — fully packed'], correct: 0 },
  { id: 4, q: 'If the poster were split vertically in half, which statement is most accurate?', opts: ['Both halves were nearly identical (symmetrical)', 'Left half had more visual elements', 'Right half had more visual elements', 'The composition deliberately broke across the center'], correct: 3 },
  { id: 5, q: 'Which typography treatment was used in the poster?', opts: ['Sans-serif in all caps with wide tracking', 'Serif with mixed case and tight leading', 'Handwritten or script-style lettering', 'No visible text — purely visual'], correct: 0 },
  { id: 6, q: 'What was the color temperature transition across the poster?', opts: ['Warm to cool (top to bottom)', 'Cool to warm (left to right)', 'Monochromatic — single temperature throughout', 'Contrasting pockets of warm and cool'], correct: 3 },
  { id: 7, q: 'How many distinct typefaces or font styles appeared in the poster?', opts: ['None — no text at all', 'Exactly one typeface', 'Two typefaces in contrast', 'Three or more typefaces'], correct: 2 },
  { id: 8, q: 'What geometric shape was most dominant in the composition?', opts: ['Circles or ellipses', 'Triangles or diagonal lines', 'Rectangles or grid structures', 'Organic / irregular shapes'], correct: 3 },
  { id: 9, q: 'Where was the primary focal point of the poster located?', opts: ['Dead center', 'Upper third (rule of thirds)', 'Lower third', 'Off-center to the left'], correct: 1 },
  { id: 10, q: 'What kind of texture or surface quality did the poster convey?', opts: ['Smooth and glossy / digital', 'Rough, grainy, or distressed', 'Paper-like or matte', 'Metallic or reflective'], correct: 1 },
];

export const INIT_TEAMS = [
  { id: 1, name: 'Null Pointer', roomId: 'ROOM01', posterId: 1, kwPts: 0, quizPts: 0, keywords: [] as string[], quizAnswers: {} as Record<number, number>, phase: 'waiting', joined: false },
  { id: 2, name: '404 Found', roomId: 'ROOM02', posterId: 2, kwPts: 0, quizPts: 0, keywords: [] as string[], quizAnswers: {} as Record<number, number>, phase: 'waiting', joined: false },
  { id: 3, name: 'Stack Smashers', roomId: 'ROOM03', posterId: 3, kwPts: 0, quizPts: 0, keywords: [] as string[], quizAnswers: {} as Record<number, number>, phase: 'waiting', joined: false },
  { id: 4, name: 'Dark Mode Gang', roomId: 'ROOM04', posterId: 4, kwPts: 0, quizPts: 0, keywords: [] as string[], quizAnswers: {} as Record<number, number>, phase: 'waiting', joined: false },
  { id: 5, name: 'Sans Serif', roomId: 'ROOM05', posterId: 5, kwPts: 0, quizPts: 0, keywords: [] as string[], quizAnswers: {} as Record<number, number>, phase: 'waiting', joined: false },
  { id: 6, name: 'Pixel Pushers', roomId: 'ROOM06', posterId: 6, kwPts: 0, quizPts: 0, keywords: [] as string[], quizAnswers: {} as Record<number, number>, phase: 'waiting', joined: false },
  { id: 7, name: 'Runtime Terror', roomId: 'ROOM07', posterId: 7, kwPts: 0, quizPts: 0, keywords: [] as string[], quizAnswers: {} as Record<number, number>, phase: 'waiting', joined: false },
  { id: 8, name: 'The Git Blame', roomId: 'ROOM08', posterId: 8, kwPts: 0, quizPts: 0, keywords: [] as string[], quizAnswers: {} as Record<number, number>, phase: 'waiting', joined: false },
  { id: 9, name: 'Overflow', roomId: 'ROOM09', posterId: 9, kwPts: 0, quizPts: 0, keywords: [] as string[], quizAnswers: {} as Record<number, number>, phase: 'waiting', joined: false },
  { id: 10, name: 'Blue Screen', roomId: 'ROOM10', posterId: 10, kwPts: 0, quizPts: 0, keywords: [] as string[], quizAnswers: {} as Record<number, number>, phase: 'waiting', joined: false },
  { id: 11, name: 'Cache Money', roomId: 'ROOM11', posterId: 1, kwPts: 0, quizPts: 0, keywords: [] as string[], quizAnswers: {} as Record<number, number>, phase: 'waiting', joined: false },
  { id: 12, name: 'Kernel Panic', roomId: 'ROOM12', posterId: 2, kwPts: 0, quizPts: 0, keywords: [] as string[], quizAnswers: {} as Record<number, number>, phase: 'waiting', joined: false },
];
