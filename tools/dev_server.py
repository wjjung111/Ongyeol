#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""로컬 개발 서버 — 정적 파일 + 온결 프록시 중계.

배포본(wjjung111.github.io)에서는 클라우드플레어 프록시(ongyeol-proxy)가 건축물대장 등을 내려주지만,
프록시는 github.io 출처만 받아서 localhost 페이지에서는 CORS로 막힌다.
이 서버는 두 가지를 한다.
  1) /__proxy/<경로>?<쿼리> 를 프록시로 대신 요청(Origin을 배포 출처로)해서 그대로 돌려준다.
  2) 내보내는 HTML 맨 앞에 작은 스크립트를 넣어, 페이지의 fetch가 프록시 주소를 부르면 /__proxy/ 로 바꿔 보낸다.
앱 코드는 건드리지 않는다(배포본 동작 그대로).

실행:  python tools/dev_server.py [포트=8765]
열기:  http://localhost:8765/기준시가.html
"""
import os
import sys
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PROXY = "https://ongyeol-proxy.woojin-apr.workers.dev"
ORIGIN = "https://wjjung111.github.io"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

INJECT = (
    "<script>(function(){var P=" + repr(PROXY) + ",f=window.fetch;"
    "window.fetch=function(u,o){try{var s=typeof u==='string'?u:(u&&u.url)||'';"
    "if(s.indexOf(P)===0)u='/__proxy'+s.slice(P.length);}catch(e){}return f.call(this,u,o);};"
    "})();</script>"
).encode("utf-8")


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")   # 고친 파일이 바로 보이게
        super().end_headers()

    def _proxy(self, body=None):
        url = PROXY + self.path[len("/__proxy"):]
        headers = {"Origin": ORIGIN, "Referer": ORIGIN + "/ongyeol/", "User-Agent": "Mozilla/5.0"}
        ct = self.headers.get("Content-Type")
        if ct:
            headers["Content-Type"] = ct
        req = urllib.request.Request(url, data=body, headers=headers, method=self.command)
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                status, data, rct = r.status, r.read(), r.headers.get("Content-Type", "application/json")
        except urllib.error.HTTPError as e:
            status, data, rct = e.code, e.read(), e.headers.get("Content-Type", "text/plain")
        except Exception as e:   # 연결 실패 → 앱의 재시도가 돌도록 502
            status, data, rct = 502, str(e).encode("utf-8"), "text/plain; charset=utf-8"
        self.send_response(status)
        self.send_header("Content-Type", rct)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path.startswith("/__proxy/"):
            return self._proxy()
        path = self.translate_path(self.path)
        if os.path.isdir(path):
            path = os.path.join(path, "index.html")
        if path.lower().endswith((".html", ".htm")) and os.path.isfile(path):
            with open(path, "rb") as fh:
                data = fh.read()
            low = data[:4096].lower()
            i = low.find(b"<head")
            if i < 0:
                i = low.find(b"<!doctype")   # head 태그 없는 파일 — doctype 뒤에(앞에 넣으면 호환 모드가 됨)
            j = data.find(b">", i) + 1 if i >= 0 else 0
            data = data[:j] + INJECT + data[j:]
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        return super().do_GET()

    def do_POST(self):
        if self.path.startswith("/__proxy/"):
            n = int(self.headers.get("Content-Length") or 0)
            return self._proxy(self.rfile.read(n) if n else b"")
        self.send_error(405)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    print("온결 로컬 서버: http://localhost:%d/  (프록시 중계 /__proxy/)" % port)
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
