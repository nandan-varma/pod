import { createBrowserRouter, RouterProvider } from "react-router"
import RequireAuth from "@/components/RequireAuth"
import RootLayout from "@/components/RootLayout"

const router = createBrowserRouter([
  {
    Component: RootLayout,
    children: [
      {
        index: true,
        lazy: async () => ({
          Component: (await import("@/pages/HomePage")).HomePage,
        }),
      },
      {
        path: "login",
        lazy: async () => ({
          Component: (await import("@/pages/LoginPage")).LoginPage,
        }),
      },
      {
        path: "auth/callback",
        lazy: async () => ({
          Component: (await import("@/pages/AuthCallbackPage")).AuthCallbackPage,
        }),
      },
      {
        Component: RequireAuth,
        children: [
          {
            path: "protected",
            lazy: async () => ({
              Component: (await import("@/pages/ProtectedPage")).ProtectedPage,
            }),
          },
          {
            path: "upload",
            lazy: async () => ({
              Component: (await import("@/pages/UploadPage")).UploadPage,
            }),
          },
        ],
      },
      {
        path: "*",
        lazy: async () => ({
          Component: (await import("@/pages/NotFoundPage")).NotFoundPage,
        }),
      },
    ],
  },
])

export function App() {
  return <RouterProvider router={router} />
}
