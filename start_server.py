import http.server
import socketserver
import webbrowser
import threading
import sys

PORT = 8080
DIRECTORY = "."

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

def open_browser():
    # Wait briefly for server to start, then open standard browser
    webbrowser.open(f"http://localhost:{PORT}/index.html")

if __name__ == "__main__":
    # Start browser thread
    threading.Timer(1.0, open_browser).start()
    
    # Start server
    try:
        with socketserver.TCPServer(("", PORT), Handler) as httpd:
            print(f"AISIA-Lab Local Web Server running on port {PORT}...")
            print("Press Ctrl+C to stop the server.")
            httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping web server. Goodbye!")
        sys.exit(0)
    except Exception as e:
        print(f"Error launching server: {e}")
        sys.exit(1)
