// Muharrir to'liq ekranda: /video/:id
import { useLocation, useParams } from "react-router-dom";
import "./app/app.css";
import { Editor } from "./app/Editor.jsx";
import { Toasts } from "./app/ui.jsx";

const VideoEditorPage = () => {
  const { id } = useParams();
  const { state } = useLocation();
  return (
    <main className="lahza">
      <Editor key={id} id={id} prompt={state?.prompt} />
      <Toasts />
    </main>
  );
};

export default VideoEditorPage;
