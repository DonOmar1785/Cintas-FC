import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({plugins:[react()],server:{port:5173,strictPort:true,proxy:{'/api/identity':{target:'http://127.0.0.1:3001'},'/api/production':{target:'http://127.0.0.1:3002'},'/api/inventory':{target:'http://127.0.0.1:3003'}}}});
