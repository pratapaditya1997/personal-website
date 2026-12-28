# Aditya Pratap Singh - Personal Portfolio

My personal website. The site features a responsive layout, a dynamic Substack integration, and a clean, minimalist design.

🔗 **Live Site:** [https://pratapaditya.com](https://pratapaditya.com)

## 🛠️ Tech Stack

- **Framework:** [React](https://react.dev/) + [Vite](https://vitejs.dev/)
- **Styling:** [Tailwind CSS (v4)](https://tailwindcss.com/)
- **Routing:** [React Router DOM](https://reactrouter.com/)
- **Icons:** [Lucide React](https://lucide.dev/)
- **Data:** Build-time Substack snapshot, refreshed in the browser via RSS to JSON

## 🚀 Getting Started

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone [https://github.com/pratapaditya1997/personal-website.git](https://github.com/pratapaditya1997/personal-website.git)
   cd personal-website
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the development server**
   ```bash
   npm run dev
   ```

   The app will be available at [http://localhost:5173](http://localhost:5173)

### 🧪 Tests

```bash
npm test
```

### 📰 Feeds

`npm run build` fetches the Substack feed, bundles it into the homepage, and
generates `dist/sitemap.xml` and `dist/rss.xml`. If the fetch fails, the build
uses the committed `build/substack-snapshot.json`; refresh it with
`npm run snapshot`.

### 📂 Project Structure

```text
├── build/               # Vite plugin: Substack snapshot, sitemap, RSS
├── test/                # Unit tests (node:test)
├── src/
│   ├── components/      # Reusable UI (Sidebar, PostCard)
│   ├── pages/           # Page views (Home, About, Projects)
│   ├── App.jsx          # Main Router setup
│   ├── index.css        # Tailwind imports
│   └── main.jsx         # Entry point
├── index.html           # Main HTML file
└── vite.config.js       # Vite configuration
```

### 🚢 Deployment

The project is deployed on Netlify.

Build Command: `npm run build`
Publish Directory: `dist`
