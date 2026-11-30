import {
  render,
  spyMiddleware,
  screen,
  fireEvent,
  waitFor,
  act,
} from "../../../../utils/test-utils";
import { setPage } from "../../../../redux/searchSlice";
import Paginator from "../Paginator";

describe("Paginator", () => {
  beforeEach(() => {
    spyMiddleware.actions = [];
  });

  it("renders correctly", () => {
    render(<Paginator totalPages={5} movieCount={100} />);
    expect(screen.getByText(/Showing 1 to 20 of 100/i)).to.exist;
  });

  it("dispatches setPage action when next button is clicked", () => {
    render(<Paginator totalPages={5} movieCount={100} />);

    fireEvent.click(screen.getByRole("button", { name: /next/i }));
    expect(spyMiddleware.actions).toContainEqual(setPage(2));
  });

  it("dispatches setPage action when previous button is clicked", async () => {
    const { store } = render(<Paginator totalPages={5} movieCount={100} />);
    act(() => {
      store.dispatch(setPage(2));
    });

    fireEvent.click(screen.getByRole("button", { name: /previous/i }));

    await waitFor(() => {
      expect(spyMiddleware.actions).toContainEqual(setPage(1));
    });
  });
});
