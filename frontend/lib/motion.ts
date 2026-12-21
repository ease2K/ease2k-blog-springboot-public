import { useLayoutEffect, useRef, type PointerEvent } from "react";
import { flushSync } from "react-dom";

// 只移动装饰层，实际链接和键盘焦点仍留在原位。
export function useIndicator<T extends HTMLElement>(selection: string, vertical = false) {
    const root = useRef<T>(null);
    useLayoutEffect(() => {
        const container = root.current;
        if (!container || !window.ResizeObserver) return;
        const update = () => {
            const selector = vertical ? "a[aria-current]" : ":scope > .active, :scope > details > summary:is(.active, .nav-more-compact-active)";
            const selected = Array.from(container.querySelectorAll<HTMLElement>(selector)).find(item => item.offsetWidth);
            container.toggleAttribute("data-indicator", !!selected);
            if (!selected) return;
            const item = selected.getBoundingClientRect(), box = container.getBoundingClientRect();
            const offset = vertical ? item.top - box.top + container.scrollTop : item.left - box.left + item.width / 2;
            container.style.setProperty("--offset", offset + "px");
            container.style.setProperty("--size", item.height + "px");
            container.style.setProperty("--start", item.left - box.left + "px");
            container.style.setProperty("--width", item.width + "px");
        };
        // 中英文切换、目录换行和导航折叠都会改变选中项的位置。
        const observer = new ResizeObserver(update);
        observer.observe(container);
        for (const child of container.children) observer.observe(child);
        update();
        return () => observer.disconnect();
    }, [selection, vertical]);
    return root;
}

export function projectLight(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== "mouse" || !matchMedia("(prefers-reduced-motion: no-preference) and (hover: hover)").matches) return;
    const card = event.currentTarget, rect = card.getBoundingClientRect();
    card.style.setProperty("--x", event.clientX - rect.left + "px");
    card.style.setProperty("--y", event.clientY - rect.top + "px");
}

// 仅手动切换时捕获主题快照，初次加载仍直接跟随系统。
export function changeTheme(button: HTMLElement, update: () => void) {
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return update();
    const rect = button.getBoundingClientRect();
    document.documentElement.style.setProperty("--origin", `${rect.x + rect.width / 2}px ${rect.y + rect.height / 2}px`);
    const transition = document.startViewTransition(() => flushSync(update));
    // 新过渡会取消上一帧快照，但不会取消 React 状态更新。
    transition.ready.catch(error => {
        if (error.name !== "AbortError") throw error;
    });
}
