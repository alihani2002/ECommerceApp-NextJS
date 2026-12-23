"use client";

import React from "react";
import Link from "next/link";
import { useStore } from "@/components/StoreProvider";
import { getEffectivePrice, PageViewType } from "@/types";
import { FreeShippingBadge, PageTracker } from "@/components/SharedWidgets";

export default function CartPage() {
  const { t, cartItems, cartSubtotal, cartFreeShipping, updateCartQty, removeCartItem } = useStore();

  return (
    <>
      <PageTracker pageType={PageViewType.Cart} />

      <div className="hero matrix-inner-hero">
        <div className="container">
          <div className="row justify-content-between">
            <div className="col-lg-5">
              <div className="intro-excerpt">
                <h1>{t("yourCart")}</h1>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="untree_co-section before-footer-section matrix-cart-page">
        <div className="container">
          {cartItems.length > 0 ? (
            <>
              <div className="row mb-5">
                <div className="site-blocks-table table-responsive">
                  <table className="table align-middle">
                    <thead>
                      <tr>
                        <th className="product-thumbnail">Image</th>
                        <th className="product-name">Product</th>
                        <th className="product-price">Price</th>
                        <th className="product-quantity">{t("quantity")}</th>
                        <th className="product-total">{t("total")}</th>
                        <th className="product-remove">Remove</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cartItems.map((item) => {
                        const imgUrl = item.Product.Images[0]?.ImageUrl || "/favicon.png";
                        const price = getEffectivePrice(item.Product);
                        return (
                          <tr key={item.Id}>
                            <td className="product-thumbnail">
                              <img
                                src={imgUrl}
                                alt={item.Product.Name}
                                className="img-fluid rounded"
                                style={{ maxWidth: 80 }}
                              />
                            </td>
                            <td className="product-name">
                              <h2 className="h6 text-black mb-1">{item.Product.Name}</h2>
                              {item.ProductSize && (
                                <small className="text-muted d-block">
                                  {t("size")}: {item.ProductSize.SizeName}
                                </small>
                              )}
                              {item.Product.HasFreeShipping && (
                                <div className="mt-1">
                                  <FreeShippingBadge />
                                </div>
                              )}
                            </td>
                            <td>{Math.round(price)} L.E</td>
                            <td>
                              <div
                                className="input-group d-flex align-items-center mx-auto"
                                style={{ maxWidth: 120 }}
                              >
                                <button
                                  type="button"
                                  onClick={() => updateCartQty(item.Id, -1)}
                                  className="btn btn-outline-dark btn-sm"
                                >
                                  &minus;
                                </button>
                                <input
                                  type="text"
                                  className="form-control form-control-sm text-center"
                                  value={item.Quantity}
                                  readOnly
                                />
                                <button
                                  type="button"
                                  onClick={() => updateCartQty(item.Id, 1)}
                                  className="btn btn-outline-dark btn-sm"
                                >
                                  +
                                </button>
                              </div>
                            </td>
                            <td className="fw-bold">{Math.round(item.Quantity * price)} L.E</td>
                            <td>
                              <button
                                type="button"
                                onClick={() => removeCartItem(item.Id)}
                                className="btn btn-dark btn-sm"
                              >
                                X
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="row justify-content-between">
                <div className="col-md-5 mb-4">
                  <Link href="/shop" className="btn btn-outline-dark btn-sm">
                    {t("continueShopping")}
                  </Link>
                </div>
                <div className="col-md-5">
                  <div className="border-bottom pb-2 mb-3">
                    <h3 className="text-black h5 text-uppercase">Cart Totals</h3>
                  </div>
                  <div className="d-flex justify-content-between mb-2">
                    <span className="text-black">{t("subtotal")}</span>
                    <strong className="text-black">{Math.round(cartSubtotal)} L.E</strong>
                  </div>
                  <div className="d-flex justify-content-between mb-3">
                    <span className="text-black">{t("shipping")}</span>
                    {cartFreeShipping ? (
                      <strong className="text-success">Free · مجاني</strong>
                    ) : (
                      <span className="text-muted">Calculated at checkout</span>
                    )}
                  </div>
                  <div className="d-flex justify-content-between border-top pt-3 mb-4">
                    <span className="text-black fw-bold">{t("total")}</span>
                    <strong className="text-black fs-5">{Math.round(cartSubtotal)} L.E</strong>
                  </div>
                  <Link href="/cart/checkout" className="btn btn-dark btn-lg w-100 py-3">
                    {t("proceedToCheckout")}
                  </Link>
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-5">
              <span className="display-3 text-muted">
                <i className="bi bi-cart"></i>
              </span>
              <h2 className="text-black mt-3">{t("emptyCart")}</h2>
              <p className="lead mb-4">{t("emptyCartDesc")}</p>
              <Link href="/shop" className="btn btn-dark btn-lg">
                {t("startShopping")}
              </Link>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
