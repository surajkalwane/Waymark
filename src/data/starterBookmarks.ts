import type { Bookmark } from '../types/bookmark';

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

function previousMonthDateIso(dayOfMonth = 15): string {
  const now = new Date();
  const prevMonthLastDay = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
  const safeDay = Math.min(dayOfMonth, prevMonthLastDay);
  const d = new Date(now.getFullYear(), now.getMonth() - 1, safeDay, 12, 0, 0);
  return d.toISOString();
}

/**
 * Curated starter bookmarks pointing to real, well-known public resources.
 * Marked explicitly as `analysisSource: 'starter'` so users can distinguish
 * them from newly fetched live AI-analyzed saves, re-analyze them live, or
 * clear them from Settings at any time.
 */
export function buildStarterBookmarks(): Bookmark[] {
  return [
    {
      id: 'starter-python-docs',
      url: 'https://docs.python.org/3/tutorial/index.html',
      normalizedUrl: 'https://docs.python.org/3/tutorial/index.html',
      domain: 'docs.python.org',
      title: 'The Python Tutorial — Official Documentation',
      description: 'Official Python 3 tutorial covering data structures, modules, classes, and the standard library.',
      summary:
        'A structured walkthrough of the Python language maintained by the Python Software Foundation. It covers core syntax, data structures, error handling, modules, and object-oriented patterns with runnable examples.',
      thumbnail: '/src/assets/images/thumb_python_docs_1798023433586.jpg',
      favicon: 'https://www.google.com/s2/favicons?domain=docs.python.org&sz=64',
      tags: ['Programming', 'Python', 'Documentation', 'Education'],
      contentType: 'documentation',
      keyTakeaways: [
        'Covers core Python data structures like lists, dicts, sets, and comprehensions.',
        'Explains module imports, virtual environments, and standard library tools.',
      ],
      suggestedSearchPhrases: ['python official tutorial', 'learn python documentation', 'python data structures guide'],
      notes: 'Good refresher chapter on virtual environments and packaging.',
      isRead: false,
      isFavorite: true,
      createdAt: previousMonthDateIso(15),
      updatedAt: previousMonthDateIso(15),
      lastViewedAt: daysAgoIso(2),
      analysisSource: 'starter',
      extractionStatus: 'ok',
      author: 'Python Software Foundation',
      mainTextExcerpt:
        'Python is an easy to learn, powerful programming language. It has efficient high-level data structures and a simple but effective approach to object-oriented programming.\nPython’s elegant syntax and dynamic typing, together with its interpreted nature, make it an ideal language for scripting and rapid application development in many areas on most platforms.\nThe Python interpreter and the extensive standard library are freely available in source or binary form for all major platforms from the Python web site.\nThis tutorial introduces the reader informally to the basic concepts and features of the Python language and system. By the end, you will be able to read and write Python modules and programs, and you will be ready to learn more about the various Python library modules described in The Python Standard Library.\nVirtual environments isolate project dependencies cleanly so packages installed for one codebase never conflict with another.',
      highlights: [
        {
          id: 'hl-starter-python-1',
          text: 'Virtual environments isolate project dependencies cleanly so packages installed for one codebase never conflict with another.',
          note: 'Always initialize venv before installing packages.',
          createdAt: previousMonthDateIso(15),
          color: 'amber',
        },
      ],
    },
    {
      id: 'starter-mdn-css-grid',
      url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout',
      normalizedUrl: 'https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout',
      domain: 'developer.mozilla.org',
      title: 'CSS Grid Layout — MDN Web Docs',
      description: 'Two-dimensional layout system for CSS allowing rows and columns with precise alignment.',
      summary:
        'Comprehensive reference on building responsive two-dimensional web layouts using CSS Grid. Includes guides on grid lines, template areas, implicit tracks, and subgrid alignment without heavy media queries.',
      thumbnail: '/src/assets/images/thumb_web_dev_1798023434069.jpg',
      favicon: 'https://www.google.com/s2/favicons?domain=developer.mozilla.org&sz=64',
      tags: ['Web Development', 'CSS', 'Design', 'Documentation'],
      contentType: 'documentation',
      keyTakeaways: [
        'Use repeat(auto-fit, minmax()) for fluid responsive card grids.',
        'Grid template areas keep complex page layouts readable.',
      ],
      suggestedSearchPhrases: ['css grid layout guide', 'responsive grid web development', 'mdn css reference'],
      notes: '',
      isRead: true,
      isFavorite: false,
      createdAt: daysAgoIso(6),
      updatedAt: daysAgoIso(6),
      lastViewedAt: daysAgoIso(1),
      analysisSource: 'starter',
      extractionStatus: 'ok',
      author: 'MDN Contributors',
      mainTextExcerpt:
        'CSS Grid Layout excels at dividing a page into major regions or defining the relationship in terms of size, position, and layer between parts of a control built from HTML primitives.\nLike tables, grid layout enables an author to align elements into columns and rows. However, many more layouts are either possible or easier with CSS grid than they were with tables.\nUsing repeat(auto-fit, minmax(260px, 1fr)) lets cards wrap naturally without brittle breakpoint rules.\nNamed grid-template-areas allow page structure to remain self-documenting across desktop and mobile viewports.',
    },
    {
      id: 'starter-pytorch-ml',
      url: 'https://pytorch.org/tutorials/beginner/basics/intro.html',
      normalizedUrl: 'https://pytorch.org/tutorials/beginner/basics/intro.html',
      domain: 'pytorch.org',
      title: 'Learn the Basics of Machine Learning with PyTorch',
      description: 'Step-by-step introduction to tensors, datasets, autograd, and training loops in PyTorch.',
      summary:
        'Introductory machine learning handbook walking through the full PyTorch workflow from tensor creation to automatic differentiation and model optimization. Useful for building and evaluating neural networks in Python.',
      thumbnail: '/src/assets/images/thumb_ai_research_1798023434228.jpg',
      favicon: 'https://www.google.com/s2/favicons?domain=pytorch.org&sz=64',
      tags: ['Artificial Intelligence', 'Machine Learning', 'Python', 'Education'],
      contentType: 'article',
      keyTakeaways: [
        'Explains tensors, DataLoaders, and GPU acceleration basics.',
        'Shows how autograd tracks gradients during training loops.',
      ],
      suggestedSearchPhrases: ['machine learning pytorch tutorial', 'neural network training python', 'unread ai links'],
      notes: 'Work through the autograd section before prototyping embeddings.',
      isRead: false,
      isFavorite: true,
      createdAt: daysAgoIso(14),
      updatedAt: daysAgoIso(14),
      lastViewedAt: null,
      analysisSource: 'starter',
      extractionStatus: 'ok',
      author: 'PyTorch Team',
      mainTextExcerpt:
        'Most machine learning workflows involve working with data, creating models, optimizing model parameters, and saving the trained models.\nTensors are a specialized data structure that are very similar to arrays and matrices. In PyTorch, we use tensors to encode the inputs and outputs of a model, as well as the model’s parameters.\nDataset stores the samples and their corresponding labels, and DataLoader wraps an iterable around the Dataset to enable easy access to batches.\nWhen training neural networks, the most frequently used algorithm is back propagation, powered by PyTorch’s built-in differentiation engine torch.autograd.',
    },
    {
      id: 'starter-design-method',
      url: 'https://linear.app/method',
      normalizedUrl: 'https://linear.app/method',
      domain: 'linear.app',
      title: 'The Linear Method — Principles for Building Software',
      description: 'Short essays on product craft, software quality, speed, and calm engineering workflows.',
      summary:
        'A collection of concise product design and software engineering principles focused on momentum, clarity, and deliberate scope. Emphasizes cutting clutter, fast interactions, and maintaining high craft as teams grow.',
      thumbnail: '/src/assets/images/thumb_design_systems_1798023434254.jpg',
      favicon: 'https://www.google.com/s2/favicons?domain=linear.app&sz=64',
      tags: ['Design', 'Productivity', 'Product', 'Web Development'],
      contentType: 'article',
      keyTakeaways: [
        'Speed and reliability shape how trustworthy software feels.',
        'Build tools that encourage clarity rather than process overhead.',
      ],
      suggestedSearchPhrases: ['product design principles', 'linear method essays', 'calm software productivity'],
      notes: '',
      isRead: true,
      isFavorite: true,
      createdAt: daysAgoIso(28),
      updatedAt: daysAgoIso(28),
      lastViewedAt: daysAgoIso(3),
      analysisSource: 'starter',
      extractionStatus: 'ok',
      author: 'Linear',
      mainTextExcerpt:
        'Software should feel fast, reliable, and purposeful. Every interaction under 50ms compounds into trust and daily momentum.\nAim for clarity over heavy configuration: build opinionated defaults that match how thoughtful teams actually work.\nSay no to unrequested clutter. A calmer workspace helps people focus on shipping meaningful improvements rather than managing their tools.',
      highlights: [
        {
          id: 'hl-starter-linear-1',
          text: 'Every interaction under 50ms compounds into trust and daily momentum.',
          createdAt: daysAgoIso(20),
          color: 'blue',
        },
      ],
    },
    {
      id: 'starter-youtube-web-build',
      url: 'https://www.youtube.com/watch?v=SqcY0GlETPk',
      normalizedUrl: 'https://www.youtube.com/watch?v=SqcY0GlETPk',
      domain: 'youtube.com',
      title: 'Building Modern Websites with React & TypeScript',
      description: 'Practical video walkthrough covering component structure, state management, and responsive styling.',
      summary:
        'Hands-on video tutorial explaining how to build clean, interactive websites using React and TypeScript from scratch. Walks through reusable components, props typing, hooks, and structuring frontend projects.',
      thumbnail: '/src/assets/images/thumb_productivity_notes_1798023434636.jpg',
      favicon: 'https://www.google.com/s2/favicons?domain=youtube.com&sz=64',
      tags: ['Web Development', 'Programming', 'React', 'Education'],
      contentType: 'video',
      keyTakeaways: [
        'Demonstrates clean component boundaries and TypeScript props.',
        'Covers practical state updates and reusable hooks.',
      ],
      suggestedSearchPhrases: ['videos about building websites', 'react typescript tutorial video', 'frontend web dev course'],
      notes: 'Great reference video to share with junior devs.',
      isRead: false,
      isFavorite: false,
      createdAt: daysAgoIso(4),
      updatedAt: daysAgoIso(4),
      lastViewedAt: null,
      analysisSource: 'starter',
      extractionStatus: 'ok',
      mainTextExcerpt:
        'This tutorial walks step-by-step through building modular React interfaces with strict TypeScript types.\nTopics covered include component composition, typed props and callbacks, derived state with useMemo, and clean responsive CSS layouts.',
    },
    {
      id: 'starter-github-ai-tools',
      url: 'https://github.com/features/copilot',
      normalizedUrl: 'https://github.com/features/copilot',
      domain: 'github.com',
      title: 'GitHub Coding Tools & Free Developer Tier',
      description: 'Overview of AI coding assistance, editor integrations, and open-source developer workflows.',
      summary:
        'Product overview covering AI coding assistance inside editors, pull request context, and the free individual tier for developers. Compares supported languages, IDE extensions, and workflow integrations.',
      thumbnail: '/src/assets/images/thumb_python_docs_1798023433586.jpg',
      favicon: 'https://www.google.com/s2/favicons?domain=github.com&sz=64',
      tags: ['Artificial Intelligence', 'Programming', 'Developer Tools', 'Productivity'],
      contentType: 'tool',
      keyTakeaways: [
        'Supports autocomplete and chat workflows inside VS Code and JetBrains.',
        'Includes a free tier with monthly completion limits for individuals.',
      ],
      suggestedSearchPhrases: ['free ai coding tools', 'github coding assistant', 'developer tools website'],
      notes: '',
      isRead: false,
      isFavorite: false,
      createdAt: daysAgoIso(9),
      updatedAt: daysAgoIso(9),
      lastViewedAt: null,
      analysisSource: 'starter',
      extractionStatus: 'ok',
      mainTextExcerpt:
        'GitHub coding tools bring inline completions, codebase chat, and pull request explanations directly into modern editors including VS Code, JetBrains IDEs, and Neovim.\nThe free individual tier provides monthly code completions and chat requests without requiring a paid subscription.',
    },
  ];
}
